# 개발용: 글자 하나('가.', '그.')를 힘 있고 또렷한 소리로 만든다. make_voice.py 다음에 돌린다
#   python dev/make_letters.py lines.json --model <Qwen3-TTS-12Hz-1.7B-CustomVoice 를 받은 폴더> --work 모음.pkl     (멈춰도 이어 한다)
# 말투를 시킬 수 있는 1.7B 모델로 '가! 나! 다! 라!'처럼 익숙한 차례로 읽힌 뒤 글자마다 잘라 모으고,
# 가장 비슷한 다른 글자보다 그 글자로 얼마나 더 들리는지(받아쓰기 모델의 확률) 재어 제일 또렷한 것을 고른다
# 결과: voice/L*.mp3, voice/3/L*.mp3, data/voice.json. 지금 소리가 더 또렷하면 그 소리를 크기만 키워 쓴다
import argparse, hashlib, importlib.util, json, os, pickle, random, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import ctranslate2, numpy as np, soundfile as sf, torch
from faster_whisper import WhisperModel
from faster_whisper.tokenizer import Tokenizer
sys.dont_write_bytecode = True; ROOT = Path(__file__).resolve().parent.parent; RATE = 24000
ASK = '유치원 선생님이 아이에게 글자를 가르치듯, 한 글자씩 힘 있고 또렷하게 말해 주세요.'
make = lambda o, v, t=0: chr(0xac00 + 588 * o + 28 * v + t); parts = lambda x: ((ord(x) - 0xac00) // 588, (ord(x) - 0xac00) // 28 % 21, (ord(x) - 0xac00) % 28)
ONSET, VOWEL = [0, 2, 3, 5, 6, 7, 9, 11, 12, 14, 15, 16, 17, 18], [0, 2, 4, 6, 8, 12, 13, 17, 18, 20] # 가나다라…, 아야어여…
ALIKE = {1: (1, 5), 5: (1, 5), 3: (3, 7), 7: (3, 7), 10: (10, 11, 15), 11: (10, 11, 15), 15: (10, 11, 15)} # ㅐ와 ㅔ처럼 소리가 같은 것
def text(x): # 함께 읽을 글자들과 읽힐 글
    o, v, t = parts(x); z = random.random(); row = [x] * 3; near = lambda L, a, n: L[(k := max(0, min(L.index(a) - random.randint(0, 3), n))):k + 4]
    if not t and v in VOWEL and z < .35: row = [make(o, w) for w in near(VOWEL, v, 6)]
    elif not t and o in ONSET and not (v == 18 and z < .5): row = [make(w, v) for w in near(ONSET, o, 10)]
    long = make(11, v) if v == 18 and not t and row == [x] * 3 else ''; gap = random.choice(['! ', ', ', '. ']) # 그으! 그으!
    return row, gap.join(c + long for c in row) + ('.' if gap == ', ' else gap.strip())
def pieces(w, n=240): # 소리 덩이들. 여린 첫소리가 잘리지 않게 앞을 넉넉히 둔다
    e = np.array([np.sqrt((w[i:i + n] ** 2).mean()) for i in range(0, len(w) - n, n)]); on = e > e.max() * .03; out = []; i = 0
    while i < len(on):
        j = i
        while j < len(on) and on[i] and on[j:j + 14].any(): j += 1
        if on[i]: out.append(w[max(0, i - 6) * n:(j + 3) * n])
        i = max(j, i + 1)
    return out
def judge(asr, clip, x): # (다른 글자보다 얼마나 더 x 로 들리나, 가장 헷갈리는 글자)
    o, v, t = parts(x); C = [x] + [make(a, v, t) for a in range(19) if a != o] + [make(o, b, t) for b in range(21) if b not in ALIKE.get(v, (v,))] + [make(o, v, k) for k in (0, 1, 4, 7, 8, 16, 17, 21) if k != t]
    tk = Tokenizer(asr.hf_tokenizer, True, task='transcribe', language='ko'); w = np.interp(np.arange(0, len(clip), 1.5), np.arange(len(clip)), clip); w = w / max(1e-6, np.abs(w).max()) * .6
    wav = np.concatenate([np.zeros(6000)] + [w, np.zeros(6000)] * 3).astype('f4'); f = asr.feature_extractor(wav); e = np.array(asr.encode(f[:, :f.shape[1] // 2 * 2]))
    got = asr.model.align(ctranslate2.StorageView.from_array(np.ascontiguousarray(np.repeat(e, len(C), 0))), tk.sot_sequence, [tk.encode(f' {c}. {c}. {c}.') for c in C], [len(wav) // 320] * len(C))
    S = [float(np.log(np.maximum(1e-9, g.text_token_probs)).sum()) for g in got]; j = 1 + int(np.argmax(S[1:])); return S[0] - S[j], C[j]
def loud(w): # 말소리의 크기를 문장보다 조금 크게. 끝은 부드럽게 줄인다
    n = 480; e = np.array([np.sqrt((w[i:i + n] ** 2).mean()) for i in range(0, len(w) - n, n)]); w = w * min(.13 / np.sqrt((e[e > e.max() * .1] ** 2).mean()), .9 / np.abs(w).max()); w[:96] *= np.linspace(0, 1, 96); w[-960:] *= np.linspace(1, 0, 960); return np.concatenate([w, np.zeros(RATE // 12)])
def read(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').copy()
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('lines'); a.add_argument('--model'); a.add_argument('--work', required=True); a.add_argument('--upto', type=int, default=99, help='이 묶음까지만'); a.add_argument('--need', type=int, default=8, help='글자마다 모을 소리'); a.add_argument('--minutes', type=float, default=0, help='0이면 모아 둔 것에서 고르기만 한다'); a.add_argument('--batch', type=int, default=28)
    o = a.parse_args(); work = Path(o.work); pool = pickle.loads(work.read_bytes()) if work.exists() else {}
    lines = {l['t'][0]: l for l in json.load(open(o.lines)) if l['lang'] == 'ko-KR' and l['slow'] and len(l['t']) == 2}; mine = [x for x, l in lines.items() if l['pack'] <= o.upto]
    asr = WhisperModel('small', compute_type='int8', cpu_threads=1, num_workers=4); listen = ThreadPoolExecutor(4); end = time.time() + o.minutes * 60; short = lambda: sorted((x for x in mine if (n := len(pool.get(x, []))) < o.need and (n < 3 or max(c[0] for c in pool[x]) < 2)), key=lambda x: (len(pool.get(x, [])), random.random())) # 셋 안에 또렷한 것이 나오면 그만 모은다
    if o.minutes and short():
        from qwen_tts import Qwen3TTSModel
        sp = importlib.util.spec_from_file_location('make_voice', ROOT / 'dev' / 'make_voice.py'); mv = importlib.util.module_from_spec(sp); sp.loader.exec_module(mv); mv.np = np
        torch.set_num_threads(4); tts = Qwen3TTSModel.from_pretrained(o.model, device_map='cpu', dtype=torch.float32); mv.quicken(tts, o.batch)
        while time.time() < end and (todo := short()[:o.batch]):
            rows = [text(x) for x in todo]; n = len(rows); torch.set_num_threads(4)
            wavs, _ = tts.generate_custom_voice(text=[r[1] for r in rows], language=['Korean'] * n, speaker=['Sohee'] * n, instruct=[ASK] * n, temperature=.9, subtalker_temperature=.9, max_new_tokens=75); got = []
            for (row, _), w, cut in zip(rows, wavs, tts.cut):
                if not cut and len(P := pieces(np.asarray(w, 'f4'))) == len(row): got += [(x, c.astype('f4')) for x, c in zip(row, P) if x in lines and .22 < len(c) / RATE < .95]
            for (x, c), (s, other) in zip(got, listen.map(lambda g: judge(asr, g[1], g[0]), got)): pool.setdefault(x, []).append((s, other, c))
            work.with_suffix('.tmp').write_bytes(pickle.dumps(pool)); os.replace(work.with_suffix('.tmp'), work); print('새 소리', len(got), '모자란 글자', len(short()), flush=True)
    book = ROOT / 'data' / 'voice.json'; files = json.loads(book.read_text()); made = lambda x: Path(files.get(x + '.', '')).name.startswith('L'); weak = [] # 이미 만들어 넣은 글자는 훨씬 나은 소리가 있을 때만 바꾼다
    def best(x):
        old = files.get(x + '.'); had = None if not old else ((w := read(ROOT / old)), *judge(asr, w, x)); new = max(pool.get(x, []), key=lambda c: c[0] - 8 * max(0, .32 - len(c[2]) / RATE), default=None)
        return (x, *((new[2], new[0], new[1], '새') if new and (not had and new[0] >= -5 or had and new[0] >= had[1] + (1 if made(x) else -.5)) else (*had, '옛') if had else (None, 0, '', '없음')))
    for x, w, s, other, kind in listen.map(best, mine):
        if kind == '옛' and made(x): continue
        print(x, kind, round(s, 1), other, end=' | ')
        if w is None: weak.append(x); continue
        p = lines[x]['pack']; f = 'voice/' + (f'{p}/' if p > 2 else '') + 'L' + hashlib.sha1(w.tobytes()).hexdigest()[:12] + '.mp3'; (ROOT / f).parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(suffix='.wav') as t: sf.write(t.name, loud(w), RATE); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t.name, '-ac', '1', '-b:a', '48k', '-map_metadata', '-1', str(ROOT / f)], check=True)
        if (old := files.get(x + '.')) and old != f: (ROOT / old).unlink(missing_ok=True)
        files[x + '.'] = f
    book.write_text(json.dumps(files, ensure_ascii=False, separators=(',', ':')) + '\n'); print('\n소리가 없는 글자', weak)
