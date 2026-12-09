# Mapa de pantallas

Referencia visual: `docs/design/screens/<archivo>.png` (y `<archivo>/code.html`, exportado de Stitch, solo referencia).
Regenerar PNG: `node scripts/capture-design-screens.mjs`.

| ID | Pantalla | Ruta | Rol | Dispositivo | Datos / RPC | Rebanada | Archivo |
|---|---|---|---|---|---|---|---|
| 1.1 | Mostrador: fila | `/mostrador` | reception, manager, owner | Tablet 1280×800 | `visits` (branch, hoy), `staff`, `call_next` | R3 | `1.1_counter_fila` |
| 1.2 | Mostrador: cobro | `/mostrador/cobro?visita=<id>` | reception+ | Tablet | `visit_items`, `services`, `products`, `complete_sale` | R4 | `1.2_counter_cobro` |
| 1.3 | Mostrador: nuevo cliente | dialog en `/mostrador` | reception+ | Tablet | `create_visit` | R3 | `1.3_counter_nuevo_cliente` |
| 1.4 | Cobro celular | `/mostrador/cobro` (layout celular) | reception+ / barber si `barber_can_charge` | Celular | igual 1.2 | R4 | `1.4_cajero_cobro_celular` |
| 1.5 | Cierre de caja | `/mostrador/caja` (con caja abierta) | reception+ | Tablet | `cash_sessions`, `close_cash` | R4 | `1.5_cajero_cierre_de_caja` |
| 1.6 | Fila celular | `/mostrador` (layout celular) | reception+ | Celular | igual 1.1 | R3 | `1.6_cajero_fila_celular` |
| — | Turnos por día (días anteriores de la Fila) | `/mostrador/historial` (botón "Días anteriores" en la Fila) | reception, manager, owner | Tablet / celular | `get_queue_day(branch, fecha)` | — | (sin diseño) |
| — | Clientes | `/mostrador/clientes` (menú Registros → Clientes; pestaña del cajero) | reception, manager, owner | Tablet / celular / escritorio | `list_customers`, `get_customer`, `save_customer`, `forget_customer` (dueño/encargado); "Dar número" con `create_visit(_customer)` | — | (sin diseño) |
| — | Ventas del día | `/mostrador/ventas` (menú Registros → Ventas; pestaña Ventas del cajero) | reception, manager, owner | Tablet / celular | `list_sales(branch, fecha)`; anular con `void_sale` | — | (sin diseño) |
| — | Cierres de caja | `/mostrador/caja/cierres` (Caja → Cierres anteriores) | reception, manager, owner | Tablet / celular | `list_cash_closings`, `cash_summary`, `list_sales(branch, caja)` | — | (sin diseño) |
| 1.7 | Apertura de caja | `/mostrador/caja` (sin caja abierta) | reception+ | Tablet | `open_cash` | R4 | `1.7_cajero_apertura_de_caja` |
| 2.1 | Mi fila y servicios | `/mi-fila` | barber | Celular | `visits` propias, `call_next`, `start_visit`, `finish_visit` | R3 | `2.1_barbero_mi_fila_y_servicios` |
| 2.2 | Mi día (comisiones cuando se activen) | `/mi-fila/dia` | barber | Celular | `my_day(staff)` | R5 | `2.2_barbero_mis_comisiones_del_d_a` |
| 3.1 | Sacá tu número | `/b/[slug]?sucursal=<id>` | público | Celular | `get_public_branch(slug)`; crear número por server action → `public_create_visit` (solo con clave secreta) | R7 | `3.1_cliente_sac_tu_n_mero` |
| 3.2 | Cartel QR | `/panel/qr?sucursal=<id>` (imprimible) | owner, manager | Papel | QR generado en el servidor (`qrcode`) | R7 | `3.2_cliente_escanear_qr_en_puerta` |
| 3.3 | Estado y cancelar turno | `/fila/[token]` | público | Celular | `get_visit_status(token)`, `cancel_visit_by_token` | R7 | `3.3_cliente_estado_y_cancelar_turno` |
| 4.1 | TV sala de espera | `/tv/[displayToken]` | público | TV 1920×1080 | `get_display_state(display_token)` + broadcast | R7 | `4.1_tv_sala_de_espera` |
| 5.1 | Reportes, metas y caja | `/panel?periodo=dia\|semana\|mes&alcance=sucursal\|todas` | owner, manager | Escritorio 1440×900 | `report_summary`, `cash_summary`; CSV en `/panel/exportar` | R5 | `5.1_due_o_reportes_metas_y_caja` |
| 5.2 | Catálogo: Servicios · Productos · Equipo | `/panel/servicios` · `/panel/productos` · `/panel/equipo` (`/panel/catalogo` redirige) | owner, manager | Escritorio / celular | `services`, `products` + `stock_levels`, `staff`; `adjust_stock`, `list_stock_movements` | R2 | `5.2_due_o_cat_logo_y_fotos_de_barberos` |
| 5.3 | Sucursales y roles | `/panel/configuracion` | owner | Escritorio | `branches`, `org_settings` | R6 | `5.3_admin_configuraci_n_sucursales_y_roles` |
| 5.4 | Liquidación de comisiones | `/panel/comisiones` | owner, manager | Escritorio | `sale_items`, `commission_payouts` | R5 | `5.4_admin_liquidaci_n_de_comisiones` |
| 5.5 | Resumen dueño celular | `/panel` (layout celular) | owner, manager | Celular | igual 5.1 | R5 | `5.5_admin_resumen_celular` |
| 5.6 | Usuarios y permisos | `/panel/usuarios` | owner | Escritorio | `memberships`, invitaciones | R6 | `5.6_admin_usuarios_y_permisos` |
| 6.1 | Iniciar sesión | `/ingresar` | — | Escritorio | Supabase Auth | R1 | `6.1_saas_iniciar_sesi_n` |
| 6.2 | Planes | `/planes` y `/panel/plan` | público / owner | Escritorio | `plans`, `plan_limits` | R6 | `6.2_saas_elecci_n_de_plan` |
| 6.3 | Onboarding negocio | `/empezar` (→ `/empezar/confirmar`) → `/empezar/negocio` → `/empezar/equipo` → `/empezar/listo` | owner nuevo | Escritorio | `signUp` + `verifyOtp` (código por correo), `slug_available`, `create_organization` (celular opcional; doble envío = mismo negocio), `setup_starter_team` | R6 | `6.3_saas_onboarding_negocio` |
| 6.4 | Elegir sucursal | `/elegir-sucursal` | cualquiera con >1 org/sucursal | Escritorio | `memberships`, `branches` | R1 | `6.4_saas_elegir_sucursal_multi_tenant` |
| 6.5 | Iniciar sesión celular | `/ingresar` | — | Celular | igual 6.1 | R1 | `6.5_saas_iniciar_sesi_n_celular` |
| 6.6 | Elegir sucursal celular | `/elegir-sucursal` | — | Celular | igual 6.4 | R1 | `6.6_saas_elegir_sucursal_celular` |
| 6.7 | Planes celular | `/planes` | — | Celular | igual 6.2 | R6 | `6.7_saas_planes_celular` |
| 6.8 | Onboarding celular | `/empezar` | — | Celular | igual 6.3 | R6 | `6.8_saas_onboarding_celular` |
| 6.9 | Recuperar clave | `/recuperar-clave` → correo → `/auth/callback` → `/nueva-clave` | — | Escritorio | Supabase Auth | R1 | `6.9_saas_recuperar_clave` |

Sin diseño en Stitch (hechas igual): Metas `/panel/metas` (tabla con la meta diaria, semanal y mensual de la sucursal y de cada barbero; tocar una fila abre la ventana para cambiarlas, con sugerencia semanal y mensual a partir de la diaria: 6 y 26 días).

Sin diseño en Stitch (hechas igual): backoffice interno: inicio `/backoffice` (`bo_list_orgs`, `bo_metrics`, `bo_list_leads`: "Para hacer hoy", dónde se traban las pruebas, cobrado por mes y registrados sin negocio), lista `/backoffice/negocios` (búsqueda y filtros por cuenta y uso), ficha de cada negocio `/backoffice/negocios/<id>` (`bo_org_detail`: pagos, plan, días, suspender/reactivar, límites, funciones, usuarios, notas, próximo contacto e historial; muestra cuánto usan el sistema, nunca su facturación ni sus clientes; no existe "entrar como el cliente") y aceptar invitación `/invitacion/<token>`.

Sin diseño todavía: agenda (R8). Portada (`/`): ver `docs/design-system.md` §Portada pública y `docs/design/landing/`.

## Navegación (04/12/2026)
Menú del dueño y del encargado agrupado por tarea (`src/components/layout/nav-config.ts`), con indicadores en vivo (`get_nav_counts`):
- **Resumen** `/panel`
- **Atención:** Fila `/mostrador` (en espera) · Cobro `/mostrador/cobro` (por cobrar) · Caja `/mostrador/caja` (abierta/cerrada; pestañas "Caja de hoy" y "Cierres anteriores")
- **Registros:** Clientes `/mostrador/clientes` · Ventas `/mostrador/ventas` · Comisiones (si el negocio las usa)
- **Catálogo:** Servicios `/panel/servicios` · Productos `/panel/productos` (stock de la sucursal) · Equipo `/panel/equipo`
- **Ajustes:** Metas · Usuarios, Configuración y Mi plan (solo dueño)

Menú del **encargado** (07/12/2026): Atención (Fila, Cobro, Caja) · Registros (Resumen del día, Clientes, Ventas) · Local (Stock, Equipo).
Entra a la Fila; en celular la barra de abajo es Fila, Cobro, Caja y Clientes. No ve el aviso de la prueba ni "Primeros pasos".

En celular la barra de abajo tiene Resumen, Fila, Cobro, Clientes y **Más** (todo el menú + Mi cuenta, sucursal y salir).
El cajero no tiene menú lateral: usa las pestañas del mostrador. La Fila tiene arriba "Días anteriores" y "Pantalla TV".
El botón de la Fila es **"Dar número"** ("cliente" queda para el módulo Clientes).

## Atención rápida (07/12/2026)
- **Registrar atención** (Fila y Cobro, todos los roles con caja; el barbero desde su celular si puede cobrar): una ventana con barbero, servicios, productos (plegados), cliente opcional y pago → `register_service`. Queda un turno "sin espera" (`source = walk_in`) con número, como si hubiera venido por la fila. **Vender producto** es la misma ventana solo con productos (reemplaza a la "venta suelta").
- **Barbero:** "Atender #N · Nombre" llama y empieza en un toque (`call_next(_start)`); con la fila vacía, "Atender cliente" (`start_walk_in`). Al terminar: "Enviar a caja" (como siempre) o "Cobrar Gs. X" (`finish_and_charge`); el botón principal es el último que usó en ese celular. Vibra cuando entra alguien para él.
- **Fila del mostrador:** "Atender ya" en la tarjeta del barbero cuando no hay nadie esperando por él; el estado sale de sus turnos.
- **Dar número:** nombre + Enter alcanza; celular y servicio opcionales; se cierra solo a los 6 s.
- **Caja:** el egreso puede ser "compra de mercadería" (suma stock; anularlo lo revierte) y el bloque "Efectivo en manos de barberos" registra la entrega con "Recibido".

## Correcciones sobre el diseño de Stitch (mandan sobre el HTML)
- **Global:** marca "Glød" (no "GLØD"); "ítems" (no "items"); avatares desde Supabase Storage con iniciales como respaldo (no URLs externas).
- **1.1 / 1.6:** "Se retiró" no es un toque directo: pide confirmación o muestra "Deshacer" (toast 5 s).
- **1.2 / 1.4:** "Confirmar cobro · Gs. X" siempre visible sin scroll en 1280×800 (columna derecha con footer fijo).
- **5.2 (04/12/2026):** cada parte es una tabla (búsqueda, filtro Activos/Inactivos/Todos, orden por columna) y se crea o edita en una ventana. Menú "⋯": activar/desactivar (nada se borra); en productos, además, ingresar mercadería, corregir stock (lo contado reemplaza al sistema, con nota) y ver movimientos (panel con qué pasó, cuánto quedó y quién). El barbero tiene "Quitar foto" (se borra del Storage). Sin el plan Pro no se muestran stock ni sus acciones.
- **5.2:** los campos "Comisión (%)" solo aparecen si el negocio usa comisiones. "Meta diaria" y "Galería rápida" quedan fuera (metas en R5). Las pantallas 2.2 y 5.4 y el menú "Comisiones" se ocultan con `commission_mode = none`.
- **1.1 / 1.6:** cada turno en espera tiene "Editar" (nombre, celular, barbero pedido, servicio; mantiene su número). "Se retiró" cancela al toque y ofrece "Deshacer" (6 s; la base permite deshacer hasta 10 min). Un llamado tiene "Empezó", "A la fila" (conserva su número) y "No vino". Los barberos sin usuario propio se terminan desde el mostrador ("Terminar y enviar a cobro").
- **1.2 / 1.4 / 1.5:** el cajero (pantalla completa) tiene pestañas Fila · Cobro · Caja · Ventas con indicadores; el dueño y el encargado llegan a lo mismo desde el menú lateral. Cobro: "Para cobrar" + "Venta suelta"; pago dividido en dos medios (el segundo completa el resto); efectivo con "Recibido" y vuelto. Caja: egresos/retiros/ingresos con motivo, ventas del turno y anulación (dueño/encargado, con motivo). El cobro desde el celular del barbero (1.4 para barberos) espera el ajuste `barber_can_charge` en Configuración.
- **Ventas y cierres (04/12/2026):** Ventas es una tabla de un día (los totales de semana/mes son de los reportes avanzados, plan Pro): venta e ítems, hora, barbero, pago, total y estado; filtros por barbero, medio de pago y estado ("N de M" + Limpiar). Los totales de arriba son del día completo. Tocar una venta abre un panel con quién cobró, ítems por barbero, pagos y vuelto; "Anular venta" (dueño/encargado, con la caja abierta) desde ese panel o el menú "⋯". Caja de hoy: "Registrar movimiento" abre una ventana (egreso, retiro o ingreso, con motivo); los movimientos se anulan con motivo y quedan tachados; las ventas del turno usan la misma tabla. Cierres anteriores: tabla (cierre, horario, quién cerró, esperado, contado, diferencia) y panel con el detalle (nota, medios de pago, movimientos y ventas). Al cerrar con diferencia se puede dejar una nota.
- **5.1 / 5.5:** "Servicios vs productos" es un porcentaje con barra en vez de la torta de 2 porciones del diseño (una torta de 2 es un antipatrón de visualización). Ventas y Caja están en el menú (ver Navegación). Filtro "Esta sucursal / Todas" cuando hay más de una.
- **3.1 / 3.3 / 4.1:** en público solo se ve nombre de pila + inicial ("Julio B."), nunca el celular. El seguimiento cambia a "¡Te toca! Pasá al Sillón N" y vibra el celular. "Mi turno #N" aparece en `/b/[slug]` si el cliente ya sacó número (cookie). La TV tiene botón "Pantalla completa" y su enlace se copia/renueva en Configuración. Con espera 0 se muestra "Enseguida".
- **Clientes (04/12/2026):** tabla (búsqueda por nombre o celular escrito de cualquier forma, filtro por última visita), ficha con números (visitas, gastó, última visita, barbero habitual), notas e historial; "Dar número" y WhatsApp desde la ficha o el menú "⋯"; "Borrar datos del cliente" (dueño/encargado, con motivo) lo deja anónimo. En "Dar número", al escribir nombre o celular aparecen los clientes que coinciden; elegir uno usa su nombre y celular y ofrece "Pedir a <barbero habitual>". El QR avisa que el celular sirve "para avisarte y reconocerte en tu próxima visita".
- **1.3:** el botón dice "Dar número" (el número se asigna al guardar, no se adelanta). Se puede elegir un barbero en descanso. Después muestra el número grande con "Imprimir ticket" (80 mm).
- **2.1:** el botón principal fijo abajo es "Llamar siguiente (#N)"; la barra inferior "Fila / Mi día" llega con comisiones (solo si el negocio las usa).
- **5.3:** Configuración = tarjetas "Negocio" (nombre, WhatsApp del dueño, enlace de la página para clientes con copiar) y "Cómo trabajan" (comisiones, el barbero cobra, turnos por celular; "Guardar ajustes" se habilita con un cambio), y la tabla de sucursales (estado, número por QR, enlace de TV con copiar/abrir). Tocar una sucursal abre su ventana; el menú "⋯" tiene cartel QR, pantalla TV, copiar/renovar enlace (con confirmación) y activar/desactivar (no se desactiva la última). En el límite del plan, "Agregar sucursal" queda apagado y se ofrece cambiar de plan. Solo dueño.
- **5.6:** Usuarios = tabla "Equipo" (persona, rol, sucursales, barbero vinculado, último ingreso) con búsqueda y filtro por rol; tocar una fila abre la ficha en una ventana (correo, desde cuándo, último ingreso, rol, sucursales con casillas, barbero vinculado; "Quitar del equipo" con confirmación); "Invitar persona" abre otra ventana; invitaciones pendientes arriba de la tabla con reenviar/anular. El encargado ve el equipo y puede vincular barberos; rol, sucursales y quitar son solo del dueño.
- **6.3 / 6.8 (04/12/2026):** registro en 4 pasos con el mismo marco (`StepShell`): en escritorio, los pasos con su para qué a la izquierda; en celular, "Paso N de 4" con barra de avance. Errores debajo de cada campo.
  1. **Tu cuenta:** nombre, correo y contraseña. Si Supabase pide confirmar el correo, `/empezar/confirmar` pide el **código** que llega por correo en la misma pantalla (reenviar con espera de 60 s y "Cambiar correo"; el correo pendiente va en una cookie, no en la URL). El botón del correo sigue funcionando. Aviso para el equipo invitado: no crear otra cuenta.
  2. **Tu barbería:** nombre; el enlace `/b/<slug>` se arma solo, se revisa mientras escribe y se cambia con "Cambiar"; "¿Cuántos locales tenés?" (uno solo → sucursal "Casa Central"; más de uno → nombre de este local); WhatsApp opcional. En escritorio, vista previa de lo que ve el cliente al escanear el QR.
  3. **Tu equipo:** "Yo también corto" ya marcado con el nombre del dueño, "Agregar barbero" (límite del plan) y servicios con precio editable y "Agregar servicio". Al menos un barbero.
  4. **Cómo se usa** (`/empezar/listo`): un día con Glød en tres momentos (sacar número, llamar y atender, cobrar y cerrar caja), "Abrir mi fila", "Imprimir el cartel QR" e invitar al equipo.
  Si ya es dueño de un negocio, `/empezar/negocio` ofrece "Ir a <negocio>" y crear otro solo con `?otro=1`. Al ingresar, quien no tiene negocio va a `/empezar/negocio`, el dueño sin barberos vuelve a `/empezar/equipo` y quien no confirmó el correo recibe otro código.
- **Primeros pasos** (sin diseño en Stitch): tarjeta arriba de la Fila y del Resumen para dueño y encargado mientras falte alguno (`get_setup_progress`: barberos, primer número, caja, primera venta, QR). Muestra el próximo paso con su botón; "Ver todos" despliega la lista; se oculta por negocio (en este navegador).
- **Mi cuenta** (`/cuenta`, sin diseño en Stitch): nombre, cambio de contraseña pidiendo la actual, mis negocios y salir de uno. Enlazada desde el encabezado y el menú lateral.
- **6.1 / 6.5:** solo correo + contraseña ("Ingresá a Glød"). El dispositivo recuerda el último correo (nunca la clave) y pone el foco en la contraseña. "¿La olvidaste?" al lado de la contraseña, "Probalo gratis" para negocios nuevos y, debajo de la tarjeta, cómo entra el equipo (invitación del dueño). Sin "celular", "código por WhatsApp" ni "Recordar este dispositivo" (la sesión ya persiste) hasta que exista ese módulo.
- **6.4 / 6.6:** la tarjeta muestra barberos activos; "Abierta · N en fila" llega con la cola (R3).
- **3.1:** agregar aviso de privacidad bajo el campo de celular y mencionar que es opcional y para avisarle.
- **6.2 / 6.7:** prueba de **10 días** (el diseño dice 7). Las tres tarjetas muestran lo mismo ("Todo incluido: fila, QR y TV, cobro, stock, caja, comisiones, metas y reportes") y cambian solo sucursales y barberos, según `docs/data-model.md` §Planes. Sacar "Roles y permisos granulares" como diferencial: los 4 roles están en todos los planes.
- **Estados faltantes** en todas: cargando, vacío, error, sin permiso, sin conexión, banner de trial y modo solo lectura (`expired`). Patrones en `docs/design-system.md`.
