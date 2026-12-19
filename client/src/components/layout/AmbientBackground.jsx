/** Static, GPU-cheap depth: two soft light pools and a perspective floor. No animation, no WebGL. */
export default function AmbientBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-20 overflow-hidden">
      <div className="absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full opacity-[0.14]" style={{ background: 'radial-gradient(closest-side, rgb(var(--accent)), transparent)' }} />
      <div className="absolute -right-32 top-1/4 h-[30rem] w-[30rem] rounded-full opacity-[0.10]" style={{ background: 'radial-gradient(closest-side, rgb(var(--violet)), transparent)' }} />
      <div className="absolute bottom-0 left-1/3 h-[24rem] w-[40rem] rounded-full opacity-[0.07]" style={{ background: 'radial-gradient(closest-side, rgb(var(--cyan)), transparent)' }} />
      <div className="floor" />
    </div>
  );
}
