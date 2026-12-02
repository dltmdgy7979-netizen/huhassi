// 그림 기본 문구 — 처음부터 '실사 사진'용이다.
//
// ★ 북사이트의 기본 문구는 '그림책 느낌, 사진 아님'이다. 그대로 가져오면 안 된다.
// ★ 장면 프롬프트(설계서 부록)는 그대로 두고, 앞뒤에 '사진으로 찍은 것처럼'과
//   '하면 안 되는 것'을 붙인다. 프롬프트 쪽에서 이미 말한 것과 겹쳐도 괜찮다.
// ★ style: "none" 으로 주문하면 아무것도 붙이지 않는다 (시험용).

const PHOTO_HEAD =
  "A real photograph, not an illustration. Shot on a full-frame digital camera, natural color, true-to-life skin texture, realistic materials and light falloff.";

const PHOTO_TAIL = [
  "Photographic rules:",
  "- Real-world photo look. Not a 3D render, not CGI, not a painting, not anime, not a cartoon, no plastic or airbrushed skin.",
  "- If the scene above has people: realistic Korean faces with natural asymmetry and pores, natural hands with exactly five fingers, natural body proportions. If it says no people, show no people at all, not even in the background or reflections.",
  "- No text, letters, numbers, signage, logos, brand names or watermarks anywhere in the image. Boards, screens and papers are blank.",
  "- Keep the camera angle described above.",
].join("\n");

function refNote(names) {
  return [
    `Reference photos attached (${names.length}): ${names.join(", ")}.`,
    "Each reference shows one specific person. Keep that person's identity exactly: same face shape, eyes, nose, mouth, hairline, skin tone and age.",
    "Do not copy the reference photo's background, pose, lighting or framing — only the person's identity.",
  ].join(" ");
}

function composePrompt(scene, { style = "photo", refNames = [] } = {}) {
  if (style === "none") return refNames.length ? `${scene}\n\n${refNote(refNames)}` : scene;
  const parts = [PHOTO_HEAD, "", scene.trim(), ""];
  if (refNames.length) parts.push(refNote(refNames), "");
  parts.push(PHOTO_TAIL);
  return parts.join("\n");
}

module.exports = { composePrompt };
