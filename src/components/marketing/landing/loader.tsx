/**
 * Loader de la portada (máx. 1,2 s). HTML y script en línea: corre mientras el navegador lee la
 * página, antes de pintar, así no parpadea ni espera a React. No espera recursos: el hero ya está
 * dibujado debajo. Solo en la primera visita de la sesión; un toque o una tecla lo saltean.
 * Fuera del árbol de React (dangerouslySetInnerHTML): React no lo hidrata ni lo toca.
 * Va primero en el layout: si el script quedara después de contenido, Chrome pintaría ese
 * contenido solo y el resto un cuadro después (retrasa el LCP). Solo se muestra en «/».
 */
const HTML = `
<i id="gl-intro" hidden></i>
<div id="gl-loader" class="gl-loader" role="status" aria-label="Cargando Glød">
  <div class="gl-loader-stripes" aria-hidden="true"></div>
  <div class="gl-loader-c" aria-hidden="true">
    <div class="gl-loader-t"><div class="gl-loader-b"><small>Turno</small><span class="gl-loader-n d"></span></div></div>
    <span class="gl-loader-logo d">Glød</span>
  </div>
  <button type="button" class="gl-loader-skip">Saltar intro</button>
</div>
<script>(function(){try{
  var el=document.getElementById("gl-loader");
  if(!el||location.pathname!=="/"||sessionStorage.getItem("glod:intro"))return;
  sessionStorage.setItem("glod:intro","1");
  el.setAttribute("data-on","");document.getElementById("gl-intro").setAttribute("data-on","");
  var done=function(){if(!el.isConnected)return;el.removeAttribute("data-on");el.remove();removeEventListener("keydown",done);};
  el.addEventListener("pointerdown",done);
  addEventListener("keydown",done);
  el.addEventListener("animationend",function(e){if(e.target===el)done();});
  setTimeout(done,1500);
}catch(e){}})();</script>`;

export function Loader() {
  return <div suppressHydrationWarning dangerouslySetInnerHTML={{ __html: HTML }} />;
}
