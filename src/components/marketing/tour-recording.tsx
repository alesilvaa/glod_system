export function TourRecording() {
  return (
    <section id="video-demo" className="tour-film" aria-labelledby="film-title">
      <div className="glod-container tour-film-inner">
        <div>
          <p className="glod-eyebrow"><span aria-hidden /> Demostración de GLØD</p>
          <h2 id="film-title">Un turno en 17 segundos.</h2>
          <p>Seguí el 18 desde que Carlos llega hasta que su corte aparece en la caja. Grabación de la demo con datos de ejemplo.</p>
        </div>
        <video controls playsInline preload="none" poster="/turno-18-poster.webp" width="1120" height="600" aria-label="Demostración grabada del turno 18">
          <source src="/turno-18.webm" type="video/webm" />
          <a href="/turno-18.webm">Ver la grabación del turno 18</a>
        </video>
      </div>
    </section>
  );
}
