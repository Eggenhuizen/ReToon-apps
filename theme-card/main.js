// Each card supplies an entity and palette. The app shares the day/night schedule.
const entities = new Set();
let watchTimer = null;
let lastMode;

function follow(id) {
  if (!id || entities.has(id)) return;
  entities.add(id);
  if (watchTimer !== null) return;
  watchTimer = setTimeout(() => {
    watchTimer = null;
    retoon.watch(Array.from(entities), () => retoon.update());
    retoon.update();
  }, 0);
}

function hour(value, fallback) {
  const number = Number(value);
  return value !== "" && Number.isInteger(number) && number >= 0 && number < 24
    ? number : fallback;
}

function mode() {
  const settings = retoon.settings;
  if (settings.mode === "day" || settings.mode === "night") return settings.mode;
  const sun = settings.sun_entity && retoon.state(settings.sun_entity);
  if (sun && sun.state === "above_horizon") return "day";
  if (sun && sun.state === "below_horizon") return "night";
  const now = new Date().getHours();
  const day = hour(settings.day_hour, 7);
  const night = hour(settings.night_hour, 20);
  const daytime = day <= night ? now >= day && now < night : now >= day || now < night;
  return daytime ? "day" : "night";
}

function command(service, id, brightness) {
  const data = { entity_id: id };
  if (brightness !== undefined) data.brightness_pct = brightness;
  retoon.call(service, data).catch(() => {
    retoon.notify({
      title: "Themakaart", message: "Lichtbediening mislukt.",
      level: "warning", tag: "theme-card"
    });
  });
}

function draw(el, card, expanded) {
  const settings = card.settings;
  const id = settings.entity;
  follow(id);
  follow(retoon.settings.sun_entity);
  lastMode = mode();
  const background = settings[lastMode + "_bg"];
  const text = settings[lastMode + "_text"];
  const accent = settings[lastMode + "_accent"];
  el.set({ bg: background, border: 0, radius: 14 });

  const state = id && retoon.state(id);
  const available = state && !["unknown", "unavailable"].includes(state.state);
  const light = Boolean(id && id.startsWith("light."));
  const on = available && state.state === "on";
  const attributes = available && state.attributes || {};
  const brightness = Number.isFinite(attributes.brightness)
    ? Math.round(attributes.brightness / 255 * 100) : null;
  const dimmable = light && available && (
    brightness !== null || (attributes.supported_color_modes || [])
      .some(colorMode => !["unknown", "onoff"].includes(colorMode))
  );

  const title = settings.title || (state && state.name) || id || "Entiteit kiezen";
  const status = !id ? "Kies een entiteit in de kaartinstellingen"
    : !available ? "Niet beschikbaar"
    : light ? (on ? (brightness === null ? "Aan" : brightness + "%") : "Uit")
    : state.state + (state.unit ? " " + state.unit : "");
  const icon = settings.icon || (light ? "mdi:lightbulb" : "mdi:information-outline");
  const compact = el.height < 104;
  const toggleWidth = light && available ? (el.width >= 260 ? 64 : 48) : 0;
  const titleWidth = Math.max(1, el.width - 48 - toggleWidth);
  el.icon(icon, { x: 6, y: compact ? 8 : 13, size: "small", color: on ? accent : text });
  el.text(title, { x: 40, y: compact ? 0 : 6, w: titleWidth, color: text, font: "body" });
  el.text(status, { x: 40, y: compact ? 23 : 32, w: titleWidth, color: on ? accent : text, font: "small" });

  if (toggleWidth) {
    el.button(on ? "Uit" : "Aan", {
      x: el.width - toggleWidth, y: 0, w: toggleWidth,
      bg: background, color: on ? accent : text, border: 1, borderColor: text, radius: 10
    }, () => command("light.toggle", id));
  }

  if (dimmable && !compact && el.width >= 224) {
    const levels = expanded ? [10, 25, 50, 75, 100] : [25, 50, 75, 100];
    const width = Math.min(94, Math.floor((el.width - 8) / levels.length) - 4);
    levels.forEach((level, index) => {
      const selected = on && brightness !== null && brightness >= level;
      el.button(level + "%", {
        x: 4 + index * (width + 4), y: 56, w: width,
        bg: background, color: selected ? accent : text,
        border: 1, borderColor: selected ? accent : text, radius: 10
      }, () => command("light.turn_on", id, level));
    });
  }
}

retoon.tile((el, card) => draw(el, card, false));
retoon.screen((el, card) => draw(el, card, true));
retoon.onSettings(() => {
  entities.clear();
  retoon.watch([], () => {});
  retoon.update();
});
setInterval(() => {
  if (lastMode !== undefined && lastMode !== mode()) retoon.update();
}, 10000);
