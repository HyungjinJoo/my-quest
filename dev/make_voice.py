# 개발용: 앱이 하는 말을 자연스러운 음성 파일로 만들고, 받아쓰기로 잘못 읽은 것을 골라낸다.
#   준비: pip install supertonic faster-whisper, ffmpeg
#   1) node dev/voice-lines.js 40 > lines.json
#   2) python dev/make_voice.py lines.json --voice F1     (다른 목소리로 바꿀 때는 --voice 만 바꿔 다시 실행)
# 결과: voice/*.mp3, data/voice.json(문장 → 파일). 확인하지 못한 말은 넣지 않는다. 그 말은 기기 음성이 읽는다
# 음성 모델: Supertone/supertonic-3 (OpenRAIL-M)
import argparse, difflib, hashlib, json, re, subprocess, sys, tempfile, time, unicodedata
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
LETTER = dict(a='에이', b='비', c='씨', d='디', e='이', f='에프', g='지', h='에이치', i='아이', j='제이', k='케이', l='엘', m='엠', n='엔', o='오', p='피', q='큐', r='알', s='에스', t='티', u='유', v='브이', w='더블유', x='엑스', y='와이', z='지')
SINO, NATIVE, TENS = ' 일이삼사오육칠팔구', ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'], ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']
def sino(n):
    if n == 0: return '영'
    return ''.join((SINO[d] if d > 1 or u == '' else '') + u for d, u in zip(map(int, f'{n % 10000:04d}'), ('천', '백', '십', '')) if d)
native = lambda n: '스무' if n == 20 else sino(n) if n >= 100 or n == 0 else TENS[n // 10] + NATIVE[n % 10]
# 소리가 같은 글자를 같게 만든 뒤 자음과 모음으로 푼다
SAME = str.maketrans({'ᅦ': 'ᅢ', 'ᅨ': 'ᅤ', 'ᅰ': 'ᅬ', 'ᅫ': 'ᅬ', 'ᆺ': 'ᆮ', 'ᆻ': 'ᆮ', 'ᆽ': 'ᆮ', 'ᆾ': 'ᆮ', 'ᇀ': 'ᆮ', 'ᇂ': 'ᆮ', 'ᆿ': 'ᆨ', 'ᆩ': 'ᆨ', 'ᇁ': 'ᆸ'})
def plain(s): return unicodedata.normalize('NFD', re.sub(r'[^0-9a-z가-힣]', '', s.lower())).translate(SAME)
def score(want, got):
    forms = [re.sub(r'\d+', lambda m: f(int(m[0])), got) for f in (sino, native)] + [got.replace('+', '더하기').replace('-', '빼기').replace('=', '은')]
    forms += [f.replace('백이', '빼기') for f in forms] # '육 빼기'와 '육백이'는 소리가 같다
    return max(difflib.SequenceMatcher(None, plain(want), plain(f), autojunk=False).ratio() for f in forms)

# 글자 이름은 이어 읽을 때의 소리대로 적어 준다(디귿이야 → 디그시야). 그대로 주면 엉뚱하게 읽는다
NAMES = {'기역': '기여기', '니은': '니으니', '디귿': '디그시', '리을': '리으리', '미음': '미으미', '비읍': '비으비', '시옷': '시오시', '이응': '이응이', '지읒': '지으시', '치읓': '치으시', '키읔': '키으기', '티읕': '티으시', '피읖': '피으비', '히읗': '히으시'}
def spoken(t):
    if m := re.fullmatch(r'(\S+) (더하기|빼기) (\S+) (\S+)!', t): return f'{m[1]}, {m[2]} {m[3]}, {m[4]}!' # '육 빼기'가 '육백이'로 들리지 않게 띄어 읽는다
    for n, i in NAMES.items():
        if t == n + '이야.': return i + '야.'
        if t.startswith(n + '을 '): return ('이응을' if n == '이응' else i[:-1] + unicodedata.normalize('NFC', unicodedata.normalize('NFD', i[-1])[0] + '을'[0:0] + '\u1173\u11af')) + t[len(n) + 1:]
    return t
ALIKE = {'p': '피', 'u': '유', 'e': '이', 'o': '오', 'g': '지', 't': '티', 'c': '씨', 'b': '비', 'r': '알', '2': '이', '5': '오', '9': '구', '4': '사', '5': '오'} # 받아쓰기가 한 글자를 영어나 숫자로 적는 일이 있다

tts = asr = None
def setup(voice):
    global tts, asr, style
    from supertonic import TTS
    from faster_whisper import WhisperModel
    tts = TTS(auto_download=True, intra_op_num_threads=2); style = tts.get_voice_style(voice_name=voice); asr = WhisperModel('small', compute_type='int8', cpu_threads=2)
def work(job):
    import numpy as np, soundfile as sf
    line, path, tries = job; t, en = line['t'], line['lang'] != 'ko-KR'; short = len(plain(t)) <= 6 and not en; best = None
    say = f'{t.upper()}.' if en and len(t) == 1 else spoken(t) if re.search(r'[.!?]$', t) else t + '.'
    for k in range(tries):
        end = ('', '!', ',')[k // 4 % 3] # 잘 안 되면 끝 부호도 바꿔 본다
        wav, _ = tts.synthesize(re.sub(r'[.!]$', end, say) if end else say, voice_style=style, lang='en' if en else 'ko', speed=(.8 if line['slow'] else .9 if en else .95) + (0, -.05, .05, -.1)[k % 4])
        wav = np.squeeze(wav); loud = np.where(np.abs(wav) > np.abs(wav).max() * .03)[0]; r = tts.sample_rate
        wav = wav[max(0, loud[0] - r // 20):loud[-1] + r // 8]; wav = wav * (.89 / np.abs(wav).max())
        near = np.pad(np.interp(np.arange(0, len(wav), r / 16000), np.arange(len(wav)), wav), 8000).astype('float32')
        got = ''.join(s.text for s in asr.transcribe(near, language='en' if en else 'ko', beam_size=1, temperature=0, without_timestamps=True)[0]).strip()
        s = max(score(t, got), score(spoken(t), got))
        if line['slow'] and len(plain(t)) <= 3 and plain(ALIKE.get(got.lower().strip('.!? '), '-')) == plain(t): s = 1
        if en and len(t) == 1 and plain(got) == plain(LETTER[t]): s = 1
        if not best or s > best[0]: best = (s, got, wav)
        if s >= (1 if short or en else .93): break
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        sf.write(f.name, best[2], r); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-ac', '1', '-ar', '24000', '-b:a', '40k', '-map_metadata', '-1', str(path)], check=True)
    return {'t': t, 'file': path.name, 'got': best[1], 'score': round(best[0], 2), 'sec': round(len(best[2]) / r, 2), 'short': short or en}

if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('lines'); a.add_argument('--voice', default='F1'); a.add_argument('--log', default='/tmp/voice-log.json'); a.add_argument('--limit', type=int); a.add_argument('--tries', type=int, default=4); a.add_argument('--retry', action='store_true', help='잘못 읽은 말만 다시 만든다'); a.add_argument('--seconds', type=float, default=1e9)
    o = a.parse_args(); lines = json.load(open(o.lines))[:o.limit]; (ROOT / 'voice').mkdir(exist_ok=True); log = Path(o.log); done = json.loads(log.read_text()) if log.exists() else {}
    # 파일 이름에 목소리까지 넣어 섞는다. 목소리를 바꾸면 이름도 바뀌어 예전 소리가 남아 들리지 않는다
    name = lambda l: hashlib.sha1(f"{o.voice}|{l['slow']}|{l['t']}".encode()).hexdigest()[:12] + '.mp3'
    todo = [l for l in lines if name(l) not in done or done[name(l)]['score'] >= .85 and not (ROOT / 'voice' / name(l)).exists() or o.retry and done[name(l)]['score'] < (1 if done[name(l)]['short'] else .9)]; began = time.time()
    with ProcessPoolExecutor(2, initializer=setup, initargs=(o.voice,)) as pool:
        for i in range(0, len(todo), 16):
            if time.time() - began > o.seconds: break
            for r in pool.map(work, [(l, ROOT / 'voice' / name(l), o.tries) for l in todo[i:i + 16]]): done[r['file']] = r
            log.write_text(json.dumps(done, ensure_ascii=False)); print(len(done), '/', len(lines), round(time.time() - began), 's', flush=True)
    ok = {l['t']: f'voice/{name(l)}' for l in lines if name(l) in done and done[name(l)]['score'] >= (1 if done[name(l)]['short'] else .85)}
    (ROOT / 'data' / 'voice.json').write_text(json.dumps(ok, ensure_ascii=False, separators=(',', ':')) + '\n')
    for f in (ROOT / 'voice').glob('*.mp3'):
        if f'voice/{f.name}' not in ok.values() and len(done) >= len(lines): f.unlink()
    print('넣은 말', len(ok), '확인 못 한 말', [(d['t'], d['got'], d['score']) for l in lines if (d := done.get(name(l))) and l['t'] not in ok])
