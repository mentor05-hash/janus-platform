# GPT(ChatGPT)에 캐릭터 렌더링 맡기기 — 단계별 가이드

이 문서 순서대로 따라 하면 된다. 메시지 상자에 붙여넣을 문장은 모두 회색 박스에 있다.
예상 소요: 준비 15분 · 만세 확정 30분~1시간 · 십이지 12종 2~3시간 · 표정·변형 1~2시간

---

## 0단계. 준비 (15분)

### 0-1. 파일 준비
1. 받은 `saju_gpt-handoff.zip`의 압축을 푼다. `gpt-handoff` 폴더가 생긴다.
2. 결과를 저장할 폴더를 따로 만든다: `gpt-results` (아래 7단계 구조 참고)

### 0-2. ChatGPT 준비
1. **이미지 생성이 되는 플랜인지 확인**한다. 무료 플랜은 하루 생성 횟수가 적어 12종 작업이 며칠 걸릴 수 있다. 유료 플랜을 권장한다.
2. **학습 사용 끄기 (중요):** 설정 → 데이터 제어에서 "모두를 위한 모델 개선"(대화 내용 학습 사용) 옵션을 끈다. 캐릭터 IP가 학습 데이터로 쓰이지 않게 하기 위해서다. 메뉴 이름은 바뀔 수 있으니 "데이터" 관련 설정에서 찾는다.
3. **상업 이용 조건 확인:** OpenAI 이용약관에서 생성 이미지의 상업적 이용과 권리 귀속 조항을 한 번 읽어 둔다.

### 0-3. 프로젝트 만들기 (권장)
ChatGPT의 "프로젝트" 기능이 있으면 쓴다. 대화가 여러 개로 나뉘어도 같은 자료와 지시를 공유할 수 있다.

1. 새 프로젝트 이름: `사주 로스트 캐릭터`
2. **프로젝트 파일**에 아래를 올린다.
   - `gpt-handoff/README.md`
   - `gpt-handoff/0_스타일참고/전체라인업.png`
   - (선택) 저장소의 `labs/saju/docs/사주앱_캐릭터바이블_v1_2026-11-28.md`
3. **프로젝트 지침**(Instructions)에 아래를 붙여넣는다.

```
너는 모바일 앱 "사주 로스트"의 캐릭터 일러스트를 렌더링하는 디자이너다.
내가 첨부하는 설계 시트는 확정된 디자인이다. 형태·비율·색·부품을 바꾸지 말고, 렌더링 품질만 높여라.
공통 규칙:
- 2D 캐릭터 일러스트, 3D·사실적 렌더 금지
- 외곽선은 진한 자주색 #3B2A33, 두껍고 깔끔하게
- 셀 셰이딩: 그림자 한 단계 + 은은한 하이라이트, 전체 그라데이션 금지
- 투명 배경 PNG, 정면, 전신, 가운데 정렬
- 이미지 안에 글자·숫자·한자·로고·워터마크 절대 금지
- 이빨·발톱 등 무서운 요소 금지, 기존 유명 캐릭터와 닮지 않게
- 한 번에 한 캐릭터만 그린다(표정·턴어라운드 시트 요청 때만 예외)
결과를 낼 때마다 시트와 달라진 부분이 있으면 스스로 짚어서 알려줘.
```

프로젝트 기능이 없으면, 매 대화의 첫 메시지 맨 앞에 위 지침을 붙여넣는다.

---

## 1단계. 간판 캐릭터 "만세" 스타일 확정 (가장 중요)

여기서 정한 그림체가 이후 모든 캐릭터의 기준이 된다. 마음에 들 때까지 이 단계만 반복한다.

1. 프로젝트 안에서 **새 대화**를 연다.
2. `1_만세/만세_정면.png`를 첨부한다.
3. 아래를 붙여넣고 보낸다.

```
첨부 이미지는 우리 앱 간판 캐릭터 "만세"(달력 요정)의 확정 설계 시트야. 아래 요구대로 고품질로 렌더링해줘.

The attached image is a flat vector character design sheet for my app's mascot "Manse", a calendar fairy.
Re-render this exact character as a polished, premium 2D character illustration for a mobile app and sticker set.

Keep exactly: the round body silhouette and proportions, the cloud tail instead of legs, the tiny arms,
the one-page calendar hat with a pink top strip, two binding rings and five small colored dots,
the star antenna on a curly stem, the bow at the chest with a five-color tassel, the dot eyes and pink blush.
Colors: body #FFE9A8, shadow #F5D27A, hat strip #FF8FAB, cloud #FFFFFF, outline #3B2A33.

Upgrade the rendering: clean confident thick plum outline with slight line weight variation,
soft cel shading with one shadow tone plus a subtle highlight, gentle rim light, crisp edges.
Front view, centered, full body, transparent background. No text, no letters, no logo, no watermark.
Cute and warm, not 3D, not glossy, no gradients across the whole body.
```

4. 결과를 **아래 체크리스트로 평가**한다.

| 확인 항목 | 통과 기준 |
|---|---|
| 실루엣 | 둥근 몸 + 구름 꼬리 + 달력 모자 + 별 안테나가 모두 있음 |
| 달력 모자 | 분홍 띠, 고리 2개, 색 점 5개(민트·코랄·노랑·흰색·남색) |
| 리본 | 가슴에 리본, 아래로 술 |
| 색 | 몸이 연노랑, 외곽선이 진한 자주색(검정 아님) |
| 그림체 | 2D, 깔끔한 굵은 선, 그림자 한 단계 |
| 금지 요소 | 글자·워터마크 없음, 다리 없음 |
| 배경 | 투명 (체크무늬로 보이거나, 다운로드한 PNG가 투명) |

5. 다르면 **틀린 부분만 짚어서** 수정 요청한다. 한 번에 1~3개씩 고치는 게 잘 먹힌다.

```
좋아. 아래만 고쳐줘. 나머지는 그대로 유지.
1) 달력 모자의 색 점이 4개야 → 5개(민트, 코랄, 노랑, 흰색, 남색)
2) 외곽선이 검정에 가까워 → 진한 자주색 #3B2A33
```

6. 그림체가 마음에 들면 **확정**한다.
   - 이미지를 다운로드해 `gpt-results/1_만세/만세_정면_확정.png`로 저장한다.
   - 그 대화에서 쓴 프롬프트와 수정 요청을 `gpt-results/작업기록.md`에 붙여넣는다(8단계 양식).
   - 배경이 투명하지 않으면 9단계 "배경이 투명하지 않음"을 참고한다.

> **확정본을 정하는 기준:** "이 그림체로 12종이 나오면 좋겠다"는 느낌이 들 때. 세부 결함(점 하나 어긋남 등)은 나중에 디자이너가 고치므로 그림체·분위기를 우선한다.

---

## 2단계. 십이지 12종 (1장씩)

**원칙:** 캐릭터 하나에 새 대화 하나를 쓰고, 매번 **확정된 만세를 함께 첨부**한다. 한 대화에서 여러 캐릭터를 이어 그리면 앞 캐릭터 특징이 섞인다.

1. 새 대화를 연다.
2. 두 장을 첨부한다.
   - 이미지 1: `2_십이지/01_찍찍_쥐.png` (그릴 캐릭터)
   - 이미지 2: `gpt-results/1_만세/만세_정면_확정.png` (그림체 기준)
3. 아래를 붙여넣되, `{특징}` 자리를 표에서 해당 캐릭터 줄로 바꾼다.

```
이미지 1은 우리 십이지 캐릭터 중 하나의 확정 설계 시트, 이미지 2는 확정된 그림체 기준이야.
이미지 1의 캐릭터를 이미지 2와 똑같은 그림체로 렌더링해줘.

Image 1 is the design sheet of one character from my app's zodiac cast. Image 2 is the approved final style reference.
Re-render the character in image 1 in exactly the same rendering style as image 2
(same outline thickness and color #3B2A33, same cel shading, same highlight and rim light).

Keep exactly the silhouette, proportions, body color, and identifying features from image 1:
{특징}.
Front view, centered, full body, transparent background, no text, no watermark.
It must stay recognizable when shrunk to 48 pixels.
```

| 파일 | {특징}에 넣을 문장 |
|---|---|
| 01_찍찍_쥐 | two large round ears with pink inner ears, small pink nose, whiskers, short thin tail, slate-navy body #8E9BB8 |
| 02_뭉게_소 | two small cream horns, side ears, a big light muzzle with two nostrils, one darker patch on the head, butter-yellow body #FFE08A |
| 03_어흥_호랑이 | round ears, three short forehead stripes and two stripes on each cheek in darker mint, small pink triangle nose, thick tail, mint body #A8DCCB |
| 04_깡총_토끼 | two long upright ears with pink inner ears, small pink nose, two tiny front teeth, mint body #A8DCCB |
| 05_용용_용 | two small yellow horns, a pink back spike on top, small light wings on both sides, belly scale lines, butter-yellow body #FFE08A |
| 06_쉬잇_뱀 | round body with a coiled tail on the right, a diamond mark on the forehead, tiny red forked tongue, coral body #FFB3A7 |
| 07_다그닥_말 | pointed ears, a darker mane tuft on top of the head, a light muzzle with two nostrils, coral body #FFB3A7 |
| 08_몽실_양 | fluffy cream cloud wool around the top of the head with bangs, two curled horns on the sides, butter-yellow face #FFE08A |
| 09_잔망_원숭이 | round side ears, a light heart-shaped face area, a small hair curl on top, curled tail, white body #FFFFFF |
| 10_꼬꼬_닭 | red three-lobed comb, small orange beak, red wattle, small wing, darker tail feathers, white body #FFFFFF |
| 11_멍뭉_개 | darker floppy ears, a darker patch around one eye, black nose, light muzzle, wagging tail, butter-yellow body #FFE08A |
| 12_꿀꿀_돼지 | triangle ears, a big pink snout with two nostrils, curly tail, slate-navy body #8E9BB8 |

4. 1단계 체크리스트 + 아래 두 가지를 확인한다.
   - 시트의 특징(귀·뿔·코 등)이 모두 있는가
   - **만세와 나란히 놓았을 때** 같은 세계 캐릭터로 보이는가 (선 두께·그림자·눈 모양)
5. 확정본을 `gpt-results/2_십이지/01_찍찍_쥐_확정.png`처럼 저장한다(원래 번호·이름 유지).
6. 12종을 다 만들면 `0_스타일참고/전체라인업.png`와 확정본들을 나란히 놓고 통일감을 본다. 튀는 캐릭터가 있으면 그 캐릭터만 다시 한다.

> **팁:** 3~4종을 만든 뒤에는 "이미지 2"로 만세 대신 **가장 잘 나온 십이지 확정본**을 넣어도 된다. 같은 동물 계열(네 발 동물 등)끼리 기준을 맞추면 통일감이 더 좋아진다.

---

## 3단계. 만세 턴어라운드

1. 새 대화, 두 장 첨부: `1_만세/만세_턴어라운드.png` + `만세_정면_확정.png`
2. 붙여넣기:

```
이미지 1은 만세의 4면 설계(정면·3/4·측면·후면), 이미지 2는 확정된 정면 렌더야.
이미지 2와 같은 그림체로 4면 턴어라운드 시트를 만들어줘.

Using image 2 as the exact approved reference and image 1 as the view guide,
create a character turnaround sheet: front, three-quarter, side (facing right), and back views in one row,
same size and baseline, identical colors, outline and shading style.
Plain white background. No text or labels.
```

3. 저장: `gpt-results/1_만세/만세_턴어라운드_확정.png`

---

## 4단계. 표정 시트

간판(만세)과 십이지 중 2~3종(용용·깡총 추천)만 먼저 한다. 나머지는 디자이너 단계에서 규칙대로 확장한다.

1. 새 대화, 두 장 첨부: `3_표정참고/표정6종_용용.png` + `2_십이지/05_용용_용_확정.png`
2. 붙여넣기:

```
이미지 1은 표정 6종 규칙, 이미지 2는 확정된 캐릭터야. 이미지 2의 얼굴만 바꿔서 표정 시트를 만들어줘.

Using image 2 as the exact reference, keep everything identical except the face.
Follow the expression guide in image 1 and create a 3x2 expression sheet, same size and position in each cell:
1 gentle default smile, 2 deadpan flat line eyes with a straight mouth (unimpressed, roasting),
3 big happy closed-eye smile with open mouth, 4 worried with slanted brows and one blue sweat drop,
5 heart-shaped eyes, 6 sleepy closed eyes with a tiny round mouth.
Transparent background, no text, no labels.
```

3. 저장: `gpt-results/3_표정/표정6종_용용_확정.png`

---

## 5단계. 일주 변형 (용 5종으로 규칙 검증)

1. 새 대화, 두 장 첨부: `4_변형참고/갑진_푸른용.png` + `05_용용_용_확정.png`
2. 붙여넣기(아래 표에서 한 줄씩 바꿔 5번 반복):

```
이미지 1은 변형 규칙 예시, 이미지 2는 확정된 캐릭터야. 형태·포즈·얼굴·그림체는 그대로 두고 색과 소품만 바꿔줘.

Using image 2 as the exact reference, keep the identical shape, pose, face and style.
Change only: body color to {몸 HEX} with shadow {그림자 HEX}, and add one small accessory: {소품}.
Transparent background, no text.
```

| 파일 | 몸 / 그림자 | 소품 |
|---|---|---|
| 갑진_푸른용 | `#A8DCCB` / `#86C4AF` | a small green two-leaf sprout growing from the top of the head |
| 병진_붉은용 | `#FFB3A7` / `#F2968A` | a small orange flame-shaped hairpin on the upper right of the head |
| 무진_노란용 | `#FFE08A` / `#F2C964` | a tiny acorn pendant on a thin cord at the chest |
| 경진_하얀용 | `#FFFFFF` / `#E9E3EF` | a small golden bell on a pink ribbon at the chest |
| 임진_검은용 | `#8E9BB8` / `#76839F` | a small blue water-drop earring hanging on the left side |

3. 저장: `gpt-results/4_변형/갑진_푸른용_확정.png` 등
4. 5종이 "같은 용, 다른 옷"으로 보이면 규칙 검증 완료. 나머지 55종은 디자이너 단계에서 같은 규칙으로 만든다(AI로 55장을 다 뽑으면 형태가 흔들리기 쉬움).

---

## 6단계. 결과 검수 (전체)

모든 확정본을 한 폴더에 모아 아래를 확인한다.

- [ ] 13종(만세 + 십이지)을 나란히 놓았을 때 같은 세계로 보인다
- [ ] 모든 이미지에 글자·워터마크가 없다
- [ ] 외곽선이 모두 진한 자주색이고 두께가 비슷하다
- [ ] 휴대폰에서 아주 작게(엄지손톱 크기) 봐도 어떤 동물인지 알 수 있다
- [ ] 유명 캐릭터와 닮아 보이는 것이 없다 (지인 2~3명에게 "어디서 본 캐릭터 같아?" 물어보기)
- [ ] 배경이 투명하다

---

## 7단계. 결과 폴더 정리

```
gpt-results/
├── 작업기록.md
├── 1_만세/       만세_정면_확정.png, 만세_턴어라운드_확정.png
├── 2_십이지/     01_찍찍_쥐_확정.png ~ 12_꿀꿀_돼지_확정.png
├── 3_표정/       표정6종_용용_확정.png, 표정6종_깡총_확정.png
├── 4_변형/       갑진_푸른용_확정.png ~ 임진_검은용_확정.png
└── 탈락/         버린 시안 (날짜_파일명으로, 지우지 말고 보관)
```

탈락 시안도 지우지 않는다. 디자이너가 방향을 잡는 데 쓰이고, 사람의 선택·수정 과정을 보여주는 기록이 된다.

---

## 8단계. 작업 기록 양식 (`작업기록.md`)

캐릭터마다 아래를 남긴다. 디자이너 인계와 권리 입증 자료가 된다.

```
## 2026-12-01 · 04_깡총_토끼
- 사용 도구: ChatGPT (플랜/모델 이름 기록)
- 첨부: 2_십이지/04_깡총_토끼.png, 1_만세/만세_정면_확정.png
- 첫 프롬프트: (붙여넣기)
- 수정 요청: 1) 귀 안쪽 분홍 추가 2) 앞니 2개로
- 시도 횟수: 4회
- 확정 파일: 2_십이지/04_깡총_토끼_확정.png
- 메모: 앞니가 계속 1개로 나와서 "two tiny separate front teeth"로 바꾸니 해결
```

---

## 9단계. 자주 생기는 문제와 해결

| 문제 | 해결 요청 문장 |
|---|---|
| 형태가 시트와 달라짐(귀가 커짐 등) | "이미지 1의 실루엣을 그대로 따라줘. {부위}가 시트보다 커졌어. 시트 비율로 돌려줘." |
| 이미지에 글자가 들어감 | "글자, 숫자, 한자를 모두 지워줘. 이미지 안에 어떤 텍스트도 넣지 마." |
| 색이 틀림 | "몸 색을 정확히 {HEX}로. 다른 부분은 그대로." (그래도 안 되면 확정 후 편집 툴로 색만 교정) |
| 너무 3D·광택이 남 | "2D flat cel shading only, no 3D, no glossy highlights, no gradient." |
| 다른 캐릭터와 그림체가 다름 | 이미지 2(기준)를 다시 첨부하고 "이미지 2와 선 두께·그림자·눈 모양을 똑같이" |
| 배경이 투명하지 않음 | "transparent background PNG로 다시 저장해줘." 그래도 안 되면 배경 제거 도구(포토샵, Canva, remove.bg 등)로 처리 |
| 유명 캐릭터와 닮음 | 폐기하고 새 대화에서 다시. 필요하면 "make it clearly original, avoid resembling any existing mascot" 추가 |
| 생성 횟수 제한에 걸림 | 다음 날 이어서. 이때도 새 대화 + 확정본 첨부 원칙 유지 |
| 요청이 거절됨 | 프롬프트에서 문제될 표현을 빼고(예: 실존 브랜드명) 다시. 그래도 안 되면 기록해 두고 다음 캐릭터로 |

---

## 10단계. 결과를 Claude에게 돌려주기

작업이 끝나면 `gpt-results` 폴더를 다시 넘겨주면 된다(압축해서 첨부하거나 저장소에 올리기). 그러면 다음을 이어서 한다.

1. 확정본을 캔버스 "캐릭터 디자인" 페이지에 붙여 설계 시트와 나란히 비교
2. 설계와 달라진 점 목록화 → 디자이너 브리프에 반영
3. 앱 시안(v2 귀여운 버전)의 임시 캐릭터를 확정본으로 교체
4. 디자이너 의뢰서 최종본 작성 (`사주앱_캐릭터IP_전략_v1` 6장 순서)
