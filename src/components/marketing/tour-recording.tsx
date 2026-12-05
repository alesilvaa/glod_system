"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { GLOD_EASE } from "@/components/motion/primitives";

export function TourRecording() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  function handlePlayClick() {
    const video = videoRef.current;
    if (!video) return;
    setStarted(true);
    void video.play();
  }

  return (
    <section id="video-demo" className="tour-film" aria-labelledby="film-title">
      <div className="glod-container tour-film-inner">
        <div>
          <p className="glod-eyebrow"><span aria-hidden /> Demostración de GLØD</p>
          <h2 id="film-title">Un turno en 17 segundos.</h2>
          <p>Seguí el 18 desde que Carlos llega hasta que su corte aparece en la caja. Grabación de la demo con datos de ejemplo.</p>
        </div>
        <div className="tour-film-frame">
          <video
            ref={videoRef}
            controls
            playsInline
            preload="none"
            poster="/turno-18-poster.webp"
            width="1120"
            height="600"
            aria-label="Demostración grabada del turno 18"
            onPlay={() => setStarted(true)}
            onEnded={() => setStarted(false)}
          >
            <source src="/turno-18.webm" type="video/webm" />
            <a href="/turno-18.webm">Ver la grabación del turno 18</a>
          </video>

          <AnimatePresence>
            {!started ? (
              <motion.button
                type="button"
                className="tour-film-overlay"
                aria-label="Reproducir demostración de 17 segundos"
                onClick={handlePlayClick}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: GLOD_EASE }}
              >
                <span className="tour-film-play" aria-hidden="true">
                  <Play />
                </span>
              </motion.button>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
