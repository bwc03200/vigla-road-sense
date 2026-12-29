import { useVigla } from "@/lib/vigla-store";
import { buildRouteState, type OsrmRouteResult } from "@/lib/routing";
import type { RouteState } from "@/types/vigla";

/** Writes route + navigation in one go, as the "tap a POI" flow does. */
export function startNavigationTo(
  destination: RouteState["destination"],
  result: OsrmRouteResult,
  extra?: Pick<RouteState, "waypoints" | "avoidTolls">,
) {
  const state = {
    ...buildRouteState(destination, result, useVigla.getState().hazards, extra?.waypoints),
    avoidTolls: extra?.avoidTolls,
  };
  useVigla.setState({
    route: state,
    footModeSteps: result.profile === "foot" ? state.steps : [],
    navigation: {
      routeCoords: state.coords,
      remainingCoords: state.coords,
      consumedCoords: [],
      steps: state.steps,
      currentStepIndex: 0,
      distanceRemainingM: state.distanceM,
      durationRemainingS: state.durationS,
      distanceToNextManeuverM: state.steps[0]?.distanceMeters ?? 0,
      offRouteM: 0,
      offRouteSince: null,
      recalculating: false,
      arrived: false,
      startedAt: new Date().toISOString(),
      alertsReceived: 0,
    },
  });
}
