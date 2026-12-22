/**
 * Última temporada con resultados suficientes para mostrarla por defecto.
 * El campeonato empieza en marzo, así que hasta abril se sigue enseñando el del año anterior.
 */
export function latestSeason(now: Date = new Date()): number {
  const APRIL = 3;
  return now.getMonth() < APRIL ? now.getFullYear() - 1 : now.getFullYear();
}
