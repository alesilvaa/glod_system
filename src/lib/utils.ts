import { createCn } from "cn/config";

/**
 * Combina clases resolviendo conflictos de Tailwind. Extendido con los tamaños de
 * letra de Glød (src/app/globals.css): sin esto, `text-label-lg` y un color como
 * `text-primary` se pisaban entre sí y uno de los dos se perdía.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display-tv", "display-ticket", "display-ticket-mobile", "display-kpi", "display-kpi-mobile",
            "headline-lg", "headline-md", "headline-sm", "body-lg", "body-md", "label-lg", "label-sm",
          ],
        },
      ],
    },
  },
});
