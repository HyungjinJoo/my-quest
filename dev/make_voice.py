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
passed = lambda d: d['score'] >= (1 if d['short'] else .9 if d['slow'] else .85)
if __name__ == '__main__':
    import numpy as np, soundfile as sf, torch
    from qwen_tts import Qwen3TTSModel
    from faster_whisper import WhisperModel
    a = argparse.ArgumentParser(); a.add_argument('lines'); a.add_argument('--voice', default='Sohee'); a.add_argument('--model', default='Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice', help='받아 둔 모델의 폴더도 된다'); a.add_argument('--log', default='/tmp/voice-log.json'); a.add_argument('--pack', help='앱에 가져올 파일 하나로 만든다'); a.add_argument('--tries', type=int, default=5); a.add_argument('--batch', type=int, default=20); a.add_argument("--threads", type=int, default=4)
    o = a.parse_args(); lines = json.load(open(o.lines)); HOME = Path(o.pack + '.d') if o.pack else ROOT / 'voice'; HOME.mkdir(exist_ok=True); log = Path(o.log); done = json.loads(log.read_text()) if log.exists() else {}
    # 파일 이름에 목소리까지 넣어 섞는다. 목소리를 바꾸면 이름도 바뀌어 예전 소리가 남아 들리지 않는다
    name = lambda l: hashlib.sha1(f"qwen|{o.voice}|{l['slow']}|{l['t']}".encode()).hexdigest()[:12] + '.mp3'
    left = lambda: sorted((l for l in lines if (d := done.get(name(l))) is None or not passed(d) and d['tries'] < o.tries or passed(d) and not (HOME / name(l)).exists()), key=lambda l: (done.get(name(l), {}).get('tries', 0), len(want(l))))
    for l in lines: # 견주는 방법을 고쳤으면 만들어 둔 것도 다시 견준다
        if (d := done.get(name(l))) and d['got'] and (HOME / name(l)).exists() and d['sec']: d['score'] = max(d['score'], round(score(want(l), d['got']), 2))
    began = time.time()
    if left():
        torch.set_num_threads(o.threads); tts = Qwen3TTSModel.from_pretrained(o.model, device_map='cpu', dtype=torch.bfloat16); asr = WhisperModel('small', compute_type='int8', cpu_threads=o.threads)
    while todo := left():
        units = []; simple = [l for l in todo if easy(l)]
        if simple: # 비슷한 길이끼리 묶되, 다시 할 때는 다른 짝과 묶이게 섞는다
            simple = simple[:48]; random.shuffle(simple); units = [simple[i:i + 4] for i in range(0, len(simple), 4)]
        else: units = [[l] for l in todo[:o.batch]]
        wavs, rate = tts.generate_custom_voice(text=[' '.join(math(script(l)) for l in u) for u in units], language=['Korean' if u[0]['lang'] == 'ko-KR' else 'English' for u in units], speaker=[o.voice] * len(units), temperature=.7, subtalker_temperature=.7, max_new_tokens=60 + 5 * max(sum(len(want(l)) for l in u) for u in units)); assert rate == RATE
        for l, wav in ((l, w) for u, wav in zip(units, wavs) for l, w in zip(u, split(np.asarray(wav, 'float32'), len(u)))):
            if wav is None or not len(wav): d = done.setdefault(name(l), {'t': l['t'], 'file': name(l), 'got': '', 'score': 0, 'sec': 0, 'short': False, 'slow': False, 'tries': 0}); d['tries'] += 1; continue
            f, en, t = name(l), l['lang'] != 'ko-KR', l['t']; short = not en and len(t) <= 4 and not l['slow']; whole = tidy(np.asarray(wav, 'float32'), False); wav = tidy(np.asarray(wav, 'float32'), True) if want(l) != t else whole
            near = np.pad(np.interp(np.arange(0, len(whole), RATE / 16000), np.arange(len(whole)), whole), 8000).astype('float32')
            got = ''.join(s.text for s in asr.transcribe(near, language='en' if en else 'ko', beam_size=1, temperature=0, without_timestamps=True, max_new_tokens=80)[0]).strip(); s = score(want(l), got)
            if wav is None or len(whole) / RATE > 2.5 + .4 * len(want(l)): s = 0
            old = done.get(f); tries = (old or {}).get('tries', 0) + 1
            if old and old['score'] > s and (HOME / f).exists(): old['tries'] = tries; continue
            done[f] = {'t': t, 'file': f, 'got': got, 'score': round(s, 2), 'sec': 0 if wav is None else round(len(wav) / RATE, 2), 'short': short, 'slow': l['slow'] or en, 'tries': tries}
            if wav is None: continue
            with tempfile.NamedTemporaryFile(suffix='.wav') as w:
                sf.write(w.name, wav, RATE); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w.name, '-ac', '1', '-b:a', '40k', '-map_metadata', '-1', str(HOME / f)], check=True)
        log.write_text(json.dumps(done, ensure_ascii=False)); print(f'{len(done)} / {len(lines)}, 남은 것 {len(left())}, {time.time() - began:.0f}초', flush=True)
    ok = {l['t']: name(l) for l in lines if name(l) in done and passed(done[name(l)])}
    if o.pack:
        Path(o.pack).write_text(json.dumps({'v': 1, 'kind': 'family-voice', 'made': True, 'clips': [{'t': t, 'type': 'audio/mpeg', 'data': base64.b64encode((HOME / f).read_bytes()).decode()} for t, f in ok.items()]}, ensure_ascii=False))
    else:
        (ROOT / 'data' / 'voice.json').write_text(json.dumps({t: f'voice/{f}' for t, f in ok.items()}, ensure_ascii=False, separators=(',', ':')) + '\n')
        for f in HOME.glob('*.mp3'):
            if f.name not in ok.values(): f.unlink()
    print('넣은 말', len(ok), '확인 못 한 말', [(d['t'], d['got'], d['score']) for l in lines if (d := done.get(name(l))) and l['t'] not in ok])
