import { lazy, Suspense, type ComponentProps } from "react";

/**
 * Leaflet + react-leaflet are ~150 KB of JavaScript and were in the main
 * bundle because HospitalDashboard (deliberately eager, see App.tsx) imports
 * the map. Loading the map on demand keeps them out of everyone's first
 * download; the placeholder fills the same box, so nothing shifts.
 */
const DonorMap = lazy(() => import("./DonorMap"));

export default function LazyDonorMap(props: ComponentProps<typeof DonorMap>) {
  return (
    <Suspense
      fallback={
        <div className="skeleton h-full min-h-[240px] w-full rounded-none" role="status" aria-label="Loading map" />
      }
    >
      <DonorMap {...props} />
    </Suspense>
  );
}
