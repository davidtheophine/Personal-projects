// Photo, on the screen itself (David, 2026-12-16): a camera's shutter, a white ring round a white disc,
// over the picture's foot, shown while the pointer is on the screen (always on a touch screen). It casts
// a soft shadow on the picture so it reads on bright salt. The mic moved beside the search field.
export default function ScreenControls({ developing = 0, onPhoto }) {
  return (
    <div className="screen-controls">
      <button
        type="button"
        className="sc sc-photo"
        aria-label="Photograph the plate"
        title="Photograph the plate (P)"
        aria-disabled={developing > 0 || undefined}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => !(developing > 0) && onPhoto?.()}
      >
        <span className="sc-ring">
          <span className="sc-shutter" />
        </span>
      </button>
    </div>
  )
}
