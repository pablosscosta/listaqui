// The link preview image (Open Graph and Twitter card), 1200x630: name, positioning sentence and
// address on the left, the real phone screen on the right. Colors and font from docs/marca.md;
// the sentence is the one in index.html's description, so the preview and the page say the same.

export const OG_SIZE = { width: 1200, height: 630 };

const PIN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="64" height="64" aria-hidden="true">
  <path fill="#B83A26" d="M16 1.5C9.6 1.5 4.5 6.5 4.5 12.8 4.5 21 16 30.5 16 30.5S27.5 21 27.5 12.8C27.5 6.5 22.4 1.5 16 1.5Z"/>
  <path fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="m10.5 13 3.8 3.8 7.2-7.3"/>
</svg>`;

export function ogImageHtml({ fontFaceCss, phoneShot }) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<style>
  ${fontFaceCss}
  * { box-sizing: border-box; margin: 0; }
  body {
    width: ${OG_SIZE.width}px;
    height: ${OG_SIZE.height}px;
    overflow: hidden;
    background: #FBF7EF;
    color: #1F2A2E;
    font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
    position: relative;
  }
  .text { position: absolute; left: 80px; top: 88px; width: 580px; }
  .brand { display: flex; align-items: center; gap: 16px; }
  h1 { font-size: 76px; font-weight: 700; letter-spacing: -0.5px; }
  p { margin-top: 32px; font-size: 34px; line-height: 1.35; }
  .address { position: absolute; left: 80px; bottom: 72px; font-size: 24px; color: #5B6670; }
  .phone {
    position: absolute;
    right: 96px;
    top: 64px;
    width: 380px;
    border: 10px solid #1F2A2E;
    border-bottom: 0;
    border-radius: 44px 44px 0 0;
    overflow: hidden;
  }
  .phone img { display: block; width: 100%; }
</style>
</head>
<body>
  <div class="text">
    <div class="brand">${PIN}<h1>Listaqui</h1></div>
    <p>Lista de compras compartilhada pela casa, com lista do mês, lista de urgentes e aviso de quem vai comprar cada item.</p>
  </div>
  <div class="address">pablosscosta.pythonanywhere.com</div>
  <div class="phone"><img src="${phoneShot}" alt=""></div>
</body>
</html>`;
}
