/** Damped spring. Everything that moves smoothly in the pet (squash, lean, wings, eyes) uses one. */
export class Spring {
  v = 0;
  constructor(public x = 0, public target = 0, public stiffness = 220, public damping = 20) {}
  update(dt: number) {
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const a = this.stiffness * (this.target - this.x) - this.damping * this.v;
      this.v += a * h;
      this.x += this.v * h;
    }
  }
  snap(value: number) { this.x = this.target = value; this.v = 0; }
  kick(impulse: number) { this.v += impulse; }
}
