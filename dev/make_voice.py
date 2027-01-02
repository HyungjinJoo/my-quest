# 개발용: 앱이 하는 말을 자연스러운 음성 파일로 만들고, 받아쓰기로 잘못 읽은 것을 골라낸다.
#   준비: pip install qwen-tts faster-whisper, ffmpeg
#   1) node dev/voice-lines.js 40 > lines.json
#   2) python dev/make_voice.py lines.json --log 기록.json     (멈춰도 같은 명령으로 이어 한다)
#   아이 이름이 든 말: node dev/voice-lines.js 0 이름 > n.json 뒤 --pack 이름목소리.json --log 다른기록.json 으로 만들어, 부모 화면의 '목소리 가져오기'로 넣는다.
#   이름이 든 결과는 공개 저장소에 올리지 않는다
# 결과: voice/*.mp3, data/voice.json(문장 → 파일). 확인하지 못한 말은 넣지 않는다. 그 말은 기기 음성이 읽는다
# 음성 모델: Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice 의 Sohee (Apache-2.0)
import argparse, base64, difflib, hashlib, json, random, re, subprocess, tempfile, time, unicodedata
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
LETTER = dict(a='에이', b='비', c='씨', d='디', e='이', f='에프', g='지', h='에이치', i='아이', j='제이', k='케이', l='엘', m='엠', n='엔', o='오', p='피', q='큐', r='알', s='에스', t='티', u='유', v='브이', w='더블유', x='엑스', y='와이', z='지')
SINO, NATIVE, TENS = ' 일이삼사오육칠팔구', ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'], ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']
def sino(n):
    if n == 0: return '영'
    return ''.join((SINO[d] if d > 1 or u == '' else '') + u for d, u in zip(map(int, f'{n % 10000:04d}'), ('천', '백', '십', '')) if d)
native = lambda n: '스무' if n == 20 else sino(n) if n >= 100 or n == 0 else TENS[n // 10] + NATIVE[n % 10]
# ㅡ 와 ㅜ: 받아쓰기는 '므'를 '무'로 적는다. 소리의 높이(포먼트)를 재 보니 실제로는 다르게 읽고 있어서 같다고 본다
# 소리가 같은 글자를 같게 만든 뒤 자음과 모음으로 푼다
SAME = str.maketrans({'ᅮ': 'ᅳ', 'ᅴ': 'ᅵ', 'ᅦ': 'ᅢ', 'ᅨ': 'ᅤ', 'ᅰ': 'ᅬ', 'ᅫ': 'ᅬ', 'ᆺ': 'ᆮ', 'ᆻ': 'ᆮ', 'ᆽ': 'ᆮ', 'ᆾ': 'ᆮ', 'ᇀ': 'ᆮ', 'ᇂ': 'ᆮ', 'ᆿ': 'ᆨ', 'ᆩ': 'ᆨ', 'ᇁ': 'ᆸ'})
SOUND = str.maketrans('ᄁᄄᄈᄊᄍᆨᆫᆮᆯᆷᆸᆼ', 'ᄀᄃᄇᄉᄌᄀᄂᄃᄅᄆᄇᅌ')
# 자음 이름의 받침은 뒤에 모음이 오면 이렇게 읽는 것이 표준이다: 디귿이 → 디그시
NAMES = {'디귿이': '디그시', '시옷이': '시오시', '지읒이': '지으시', '치읓이': '치으시', '키읔이': '키으기', '티읕이': '티으시', '피읖이': '피으비', '히읗이': '히으시', '디귿을': '디그슬', '시옷을': '시오슬', '지읒을': '지으슬', '치읓을': '치으슬', '키읔을': '키으글', '티읕을': '티으슬', '피읖을': '피으블', '히읗을': '히으슬'}
def plain(s):
    for a, b in NAMES.items(): s = s.replace(a, b)
    s = re.sub(r'(?<![a-z])([a-z])(?:[ -]?\1)?(?![a-z])', lambda m: (LETTER.get(m[1]) or m[1]) * (2 if len(m[0]) > 1 else 1), s.lower()) if re.search('[가-힣]', s) else s # bb → 비비
    s = unicodedata.normalize('NFD', re.sub(r'[^0-9a-z가-힣]', '', s)).translate(SAME)
    # 이어지는 소리를 같게 본다: '일은 이'와 '이르니', '육 빼기'와 '육백이'. 첫소리 ㅇ 은 소리가 없다
    s = re.sub('([ᆫᆯᆷ])ᄒ', r'\1', s) # 탐험과 타먼: 울림소리 뒤의 ㅎ 은 약해진다
    return re.sub('ᄋ', '', s).translate(SOUND).replace('ᅵᅣ', 'ᅵᅡ')
def score(want, got):
    forms = [re.sub(r'\d+', lambda m: f(int(m[0])), got) for f in (sino, native)] + [got.replace('+', '더하기').replace('-', '빼기').replace('=', '은')]
    forms.append(re.sub(r'\d+', lambda m: sino(int(m[0])), re.sub(r'\d+(?= ?(시|개|마리|명|살|대|송이|자루|권|번))', lambda m: native(int(m[0])), got))) # 5시 30분 → 다섯 시 삼십 분
    forms = [re.sub('도 ?하기', '더하기', f) for f in forms]
    forms += [f.replace('백이', '빼기') for f in forms] # '육 빼기'와 '육백이'는 소리가 같다
    return max(difflib.SequenceMatcher(None, plain(want), plain(f), autojunk=False).ratio() for f in forms)

RATE = 24000
# 글자나 낱말만 따로 읽히면 짧게 뭉개지거나 엉뚱한 말을 한다. 문장 속에서 읽히고 맨 앞만 잘라 쓴다
def want(l):
    t = l['t']
    if l['lang'] != 'ko-KR': return f'{t.upper()}. {t.upper()}. This is the letter {t.upper()}.' if len(t) == 1 else f'{t.capitalize()}. {t.capitalize()}. This is the word {t}.' if not re.search(r'[.!?,]$', t) else t
    return f'{t} {t} 이 글자를 찾아봐.' if l['slow'] and len(l['parts']) == 1 and ' ' not in t else t
def script(l): # 읽힐 글. 같은 글자를 두 번 읽을 때는 쉼표로 잇는다: 가, 가. 이 글자를 찾아봐.
    t = l['t']
    if l['lang'] != 'ko-KR': return want(l) if re.search(r'[.!?]$', want(l)) else t + '.'
    return re.sub(r'(^| )(\S+)\. \2\.', r'\1\2, \2.', want(l))
def levels(wav):
    n = RATE // 100; e = np.array([np.sqrt((wav[i:i + n] ** 2).mean()) for i in range(0, len(wav) - n, n)]); return n, e > e.max() * .025
def tidy(wav, cut): # 앞뒤 빈 곳을 떼고, 너무 긴 쉼을 줄이고, 크기를 맞춘다
    n, on = levels(wav); at = np.where(on)[0]; first, last = at[0], at[-1]
    if cut:
        last = next((i for i in range(first + 12, first + 120) if not on[i:i + 8].any()), None)
        if last is None: return None
    keep, rest = [], 0
    for i in range(max(0, first - 4), min(len(on), last + 1)):
        rest = 0 if on[i] else rest + 1
        if rest <= 80: keep.append(wav[i * n:(i + 1) * n]) # 쉼은 0.8초까지
    tail = wav[(last + 1) * n:(last + 9) * n]; out = np.concatenate([*keep, tail * np.linspace(1, 0, len(tail)), np.zeros(RATE // 12)])
    return out * min(.11 / np.sqrt((out[np.abs(out) > .02] ** 2).mean()), .95 / np.abs(out).max())
# 말이 따박따박 끊겨 들리지 않게 쉼을 다듬는다. 문장 사이는 앞말이 길수록 조금 더 쉬고(0.3~0.5초), 쉼표는 짧게, 낱말 사이의 쉼은 줄인다
flows = lambda l: l['lang'] == 'ko-KR' and not l['slow'] and ' ' in l['t']
def flow(wav, t):
    n, on = levels(wav); at = np.where(on)[0]; gaps, begin = [], None
    for i in range(at[0], at[-1] + 1):
        if not on[i]: begin = i if begin is None else begin
        elif begin is not None: gaps.append((i - begin, begin)); begin = None
    size = lambda s: len(re.findall('[가-힣]', s)); bits = re.split(r'(?<=[.!?,]) ', t); marks = [(b[-1], size(b)) for b in bits[:-1]]
    big = sorted(b for g, b in sorted(gaps, reverse=True)[:len(marks)] if g >= 15); sure = len(big) == len(marks); out, last = [], 0
    for g, b in gaps:
        if b in big: mark, syl = marks[big.index(b)] if sure else ('.', 8); want_ = min(22, 14 + syl // 2) if mark == ',' else min(48, 32 + syl)
        elif g >= 9: want_ = max(7, g // 2)
        else: continue
        if want_ >= g: continue
        keep = want_ // 2; out += [wav[last * n:(b + keep) * n]]; last = b + g - (want_ - keep)
    out.append(wav[last * n:]); k = RATE // 400 # 자른 곳에서 딱 소리가 나지 않게 이어 붙인다
    res = out[0]
    for x in out[1:]: r = np.linspace(0, 1, k); res = np.concatenate([res[:-k], res[-k:] * (1 - r) + x[:k] * r, x[k:]])
    return res
# 짧은 말은 하나씩 읽히면 엉뚱한 말을 자주 한다. 네 개를 한 글로 이어 읽히고, 가장 길게 쉰 곳에서 나눈다
easy = lambda l: l['lang'] == 'ko-KR' and not l['slow'] and len(l['t']) <= 24 and not re.search(r'[.!?,] ', l['t'])
math = lambda t: re.sub(r'!$', '.', t) if re.search('더하기|빼기', t) else t
def split(wav, count):
    if count == 1: return [wav]
    n, on = levels(wav); at = np.where(on)[0]; gaps, rest = [], 0
    for i in range(at[0], at[-1] + 1):
        if on[i]:
            if rest >= 15: gaps.append((rest, i - rest // 2))
            rest = 0
        else: rest += 1
    if len(gaps) < count - 1: return [None] * count
    cuts = sorted(i for _, i in sorted(gaps)[-(count - 1):]); return [wav[a * n:b * n] for a, b in zip([0, *cuts], [*cuts, len(on)])]
# 느린 컴퓨터에서도 빨리 만들게 고친다. 나오는 소리는 같다: 한 마디(0.08초)마다 열다섯 번 도는 작은 모델을 군더더기 없이 돌리고,
# 행렬을 미리 접어 두고(oneDNN), 소리는 하나씩 나눠 풀어 메모리를 아낀다
def quicken(tts, rows):
    import types, torch, torch.nn.functional as F
    from concurrent.futures import ThreadPoolExecutor
    from transformers import StoppingCriteriaList
    class Packed(torch.nn.Module):
        def __init__(self, l): super().__init__(); self.w = torch.ops.mkldnn._reorder_linear_weight(l.weight.data, rows); self.b = l.bias.data if l.bias is not None else None
        def forward(self, x): return torch.ops.mkldnn._linear_pointwise(x, self.w, self.b, 'none', [], '')
    # 앞서 계산한 것을 마디마다 통째로 베끼지 않고, 넉넉히 잡아 둔 자리에 덧붙인다
    from transformers.cache_utils import DynamicLayer
    def update(self, k, v, *_, **__):
        if not self.is_initialized: self.lazy_initialization(k); self.room = None; self.size = 0
        need = self.size + k.shape[2]
        if self.room is None or self.room[0].shape[2] < need:
            new = [t.new_empty(*t.shape[:2], need + 128, t.shape[3]) for t in (k, v)]
            if self.room: [n[:, :, :self.size].copy_(o[:, :, :self.size]) for n, o in zip(new, self.room)]
            self.room = new
        for o, t in zip(self.room, (k, v)): o[:, :, self.size:need] = t
        self.size = need; self.keys, self.values = (o[:, :, :need] for o in self.room); return self.keys, self.values
    DynamicLayer.update = update
    # 열에 아홉이 말을 마치면 멈춘다. 끝낼 줄 모르는 몇 개를 기다리느라 시간의 절반이 갔다. 못 마친 것은 cut 에 적어 두고 버린다
    talker = tts.model.talker; begin = talker.generate; END = tts.model.config.talker_config.codec_eos_token_id; tts.cut = []
    def enough(ids, scores, **_):
        over = (ids == END).any(1); tts.cut = (~over).tolist(); return torch.full((len(ids),), bool(over.float().mean() >= .9), device=ids.device)
    talker.generate = lambda *a, **k: begin(*a, **{**k, 'stopping_criteria': StoppingCriteriaList([enough])})
    def fold(m):
        for n, c in m.named_children(): setattr(m, n, Packed(c)) if type(c) is torch.nn.Linear else fold(c)
    cp = tts.model.talker.code_predictor; c = cp.config; H, G, D, N = c.num_attention_heads, c.num_key_value_heads, c.head_dim, c.num_code_groups - 1; fold(tts.model.talker)
    cos, sin = (t[None] for t in cp.model.rotary_emb(torch.zeros(1, 1), torch.arange(N + 1)[None]))
    turn = lambda x, a, b: x * cos[:, :, a:b] + torch.cat((-x[..., D // 2:], x[..., :D // 2]), -1) * sin[:, :, a:b]
    norm = lambda m, x: F.rms_norm(x, (x.shape[-1],), m.weight, c.rms_norm_eps)
    @torch.inference_mode()
    def generate(self, inputs_embeds, top_k=50, temperature=.9, **_):
        B = inputs_embeds.shape[0]; x = cp.small_to_mtp_projection(inputs_embeds); a, out = 0, []; K = [inputs_embeds.new_zeros(2, B, G, N + 1, D) for _ in cp.model.layers]
        for i in range(N):
            b = a + x.shape[1]
            for l, kv in zip(cp.model.layers, K):
                at, h = l.self_attn, norm(l.input_layernorm, x); q = turn(norm(at.q_norm, at.q_proj(h).view(B, -1, H, D)).transpose(1, 2), a, b)
                kv[0][:, :, a:b] = turn(norm(at.k_norm, at.k_proj(h).view(B, -1, G, D)).transpose(1, 2), a, b); kv[1][:, :, a:b] = at.v_proj(h).view(B, -1, G, D).transpose(1, 2)
                k, v = (t[:, :, :b].repeat_interleave(H // G, 1) for t in kv)
                x = x + at.o_proj(F.scaled_dot_product_attention(q, k, v, is_causal=i == 0).transpose(1, 2).reshape(B, b - a, -1)); h = norm(l.post_attention_layernorm, x)
                x = x + l.mlp.down_proj(F.silu(l.mlp.gate_proj(h)) * l.mlp.up_proj(h))
            top, at = (cp.lm_head[i](norm(cp.model.norm, x[:, -1])) / temperature).topk(top_k); t = at.gather(1, torch.multinomial(top.softmax(-1), 1)); out.append(t); a = b
            if i < N - 1: x = cp.small_to_mtp_projection(cp.model.codec_embedding[i](t))
        return types.SimpleNamespace(sequences=torch.cat(out, 1), hidden_states=None)
    cp.generate = types.MethodType(generate, cp); tk = tts.model.speech_tokenizer; one = tk.decode; cores = torch.get_num_threads()
    def decode(items):
        with ThreadPoolExecutor(cores, initializer=lambda: torch.set_num_threads(1)) as p: got = list(p.map(torch.inference_mode()(lambda i: one([i])), items)) # 갈래마다 따로 꺼야 기울기를 남기지 않는다
        torch.set_num_threads(cores); return [g[0][0] for g in got], got[0][1]
    tk.decode = decode
passed = lambda d: d['score'] >= (1 if d['short'] else .9 if d['slow'] else .85)
if __name__ == '__main__':
    import numpy as np, soundfile as sf, torch
    from qwen_tts import Qwen3TTSModel
    from faster_whisper import WhisperModel
    from concurrent.futures import ThreadPoolExecutor
    a = argparse.ArgumentParser(); a.add_argument('lines'); a.add_argument('--voice', default='Sohee'); a.add_argument('--model', default='Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice', help='받아 둔 모델의 폴더도 된다'); a.add_argument('--log', default='/tmp/voice-log.json'); a.add_argument('--pack', help='앱에 가져올 파일 하나로 만든다'); a.add_argument('--tries', type=int, default=5); a.add_argument('--batch', type=int, default=24); a.add_argument("--threads", type=int, default=4)
    o = a.parse_args(); lines = json.load(open(o.lines)); HOME = Path(o.pack + '.d') if o.pack else ROOT / 'voice'; HOME.mkdir(exist_ok=True); log = Path(o.log); done = json.loads(log.read_text()) if log.exists() else {}
    # 파일 이름에 목소리까지 넣어 섞는다. 목소리를 바꾸면 이름도 바뀌어 예전 소리가 남아 들리지 않는다
    name = lambda l: (f"{l['pack']}/" if l.get('pack', 2) > 2 else '') + hashlib.sha1(f"{'qwen2' if flows(l) else 'qwen'}|{o.voice}|{l['slow']}|{l['t']}".encode()).hexdigest()[:12] + '.mp3'
    left = lambda: sorted((l for l in lines if (d := done.get(name(l))) is None or not passed(d) and d['tries'] < o.tries or passed(d) and not (HOME / name(l)).exists()), key=lambda l: (min(done.get(name(l), {}).get('tries', 0), 1), l.get('pack', 2), done.get(name(l), {}).get('tries', 0), len(want(l))))
    for l in lines: # 견주는 방법을 고쳤으면 만들어 둔 것도 다시 견준다
        if (d := done.get(name(l))) and d['got'] and (HOME / name(l)).exists() and d['sec']: d['score'] = max(d['score'], round(score(want(l), d['got']), 2))
    book = ROOT / 'data' / 'voice.json'; strong = {} if o.pack or not book.exists() else {t: f for t, f in json.loads(book.read_text()).items() if Path(f).name.startswith('L')} # make_letters.py 로 만든 글자 소리는 그대로 둔다
    lines = [l for l in lines if l['t'] not in strong]; began = time.time()
    if left():
        torch.set_num_threads(o.threads); tts = Qwen3TTSModel.from_pretrained(o.model, device_map='cpu', dtype=torch.float32); quicken(tts, o.batch); asr = WhisperModel('small', compute_type='int8', cpu_threads=1, num_workers=o.threads); listen = ThreadPoolExecutor(o.threads)
        def hear(job): return '' if job[0] is None else ''.join(s.text for s in asr.transcribe(job[0], language=job[1], beam_size=1, temperature=0, without_timestamps=True, max_new_tokens=80)[0]).strip()
    while todo := left():
        at = time.time()
        units = []; simple = [l for l in todo if easy(l)]
        if simple: # 비슷한 길이끼리 묶되, 다시 할 때는 다른 짝과 묶이게 섞는다
            simple = sorted(simple[:o.batch * 4], key=lambda l: len(want(l))); units = [simple[i:i + 16] for i in range(0, len(simple), 16)]; [random.shuffle(u) for u in units]; units = [u[i:i + 4] for u in units for i in range(0, len(u), 4)]
        else: units = [[l] for l in todo[:o.batch]]
        torch.set_num_threads(o.threads) # 받아쓰기가 줄여 놓은 것을 되돌린다
        wavs, rate = tts.generate_custom_voice(text=[' '.join(re.sub(r'([^.!?])$', r'\1.', math(script(l))) for l in u) for u in units], language=['Korean' if u[0]['lang'] == 'ko-KR' else 'English' for u in units], speaker=[o.voice] * len(units), temperature=.9, subtalker_temperature=.9, max_new_tokens=35 + 4 * max(sum(len(want(l)) for l in u) for u in units)); assert rate == RATE; made = time.time()
        pairs = [(l, None if w is None or not len(w) else np.asarray(w, 'float32')) for u, wav, cut in zip(units, wavs, tts.cut) for l, w in zip(u, [None] * len(u) if cut else split(np.asarray(wav, 'float32'), len(u)))]
        near = lambda w: np.pad(np.interp(np.arange(0, len(w), RATE / 16000), np.arange(len(w)), w), 8000).astype('float32')
        heard = list(listen.map(hear, [(None if w is None else near(tidy(w, False)), 'ko' if l['lang'] == 'ko-KR' else 'en') for l, w in pairs]))
        for (l, wav), got in zip(pairs, heard):
            if wav is None: d = done.setdefault(name(l), {'t': l['t'], 'file': name(l), 'got': '', 'score': 0, 'sec': 0, 'short': False, 'slow': False, 'tries': 0}); d['tries'] += 1; continue
            (HOME / name(l)).parent.mkdir(exist_ok=True); f, en, t = name(l), l['lang'] != 'ko-KR', l['t']; short = not en and len(t) <= 4 and not l['slow']; whole = tidy(wav, False); wav = tidy(wav, True) if want(l) != t else whole
            if flows(l): wav = flow(wav, t)
            s = score(want(l), got)
            if wav is None or len(whole) / RATE > 2.5 + .4 * len(want(l)): s = 0
            old = done.get(f); tries = (old or {}).get('tries', 0) + 1
            if old and old['score'] > s and (HOME / f).exists(): old['tries'] = tries; continue
            done[f] = {'t': t, 'file': f, 'got': got, 'score': round(s, 2), 'sec': 0 if wav is None else round(len(wav) / RATE, 2), 'short': short, 'slow': l['slow'] or en, 'tries': tries}
            if wav is None: continue
            with tempfile.NamedTemporaryFile(suffix='.wav') as w:
                sf.write(w.name, wav, RATE); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w.name, '-ac', '1', '-b:a', '40k', '-map_metadata', '-1', str(HOME / f)], check=True)
        log.write_text(json.dumps(done, ensure_ascii=False)); print(f'{len(done)} / {len(lines)}, 남은 것 {len(left())}, {time.time() - began:.0f}초, 이번에 {len(wavs)}글 만들기 {made - at:.0f}초 확인 {time.time() - made:.0f}초', flush=True)
    ok = {l['t']: name(l) for l in lines if name(l) in done and passed(done[name(l)])}
    if o.pack:
        Path(o.pack).write_text(json.dumps({'v': 1, 'kind': 'family-voice', 'made': True, 'clips': [{'t': t, 'type': 'audio/mpeg', 'data': base64.b64encode((HOME / f).read_bytes()).decode()} for t, f in ok.items()]}, ensure_ascii=False))
    else:
        book.write_text(json.dumps({t: f'voice/{f}' for t, f in ok.items()} | strong, ensure_ascii=False, separators=(',', ':')) + '\n')
        for f in HOME.rglob('*.mp3'):
            if str(f.relative_to(HOME)) not in ok.values() and f'voice/{f.relative_to(HOME)}' not in strong.values(): f.unlink()
    print('넣은 말', len(ok), '확인 못 한 말', [(d['t'], d['got'], d['score']) for l in lines if (d := done.get(name(l))) and l['t'] not in ok])
