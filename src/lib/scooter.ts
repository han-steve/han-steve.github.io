// A small stand-in for the project's MuJoCo scooter: a leaning bicycle model held at 12 mph.
// Its inputs are the lean, how fast it is tipping and the steering angle. It makes one of five
// steering adjustments, 30 times a second.
import weights from './scooter-policy.json';

export const DECISIONS_PER_SECOND = 30;
export const MAX_STEER = 0.61; // 35°
export const FALLEN = 0.79; // 45°
export const ADJUSTMENTS = [-0.07, -0.028, 0, 0.028, 0.07]; // radians per decision

const SPEED = 5.36; // 12 mph in m/s
const GRAVITY = 9.81;
const MASS_HEIGHT = 0.55;
const WHEELBASE = 0.9;

export interface Ride {
	lean: number; // radians, positive to the right
	leanRate: number;
	steer: number; // radians, positive to the right
	heading: number;
	x: number;
	z: number;
}

export const newRide = (lean = 0): Ride => ({ lean, leanRate: 0, steer: 0, heading: 0, x: 0, z: 0 });

/** Advance the ride by a short time step while the handlebars turn at `steerRate`. */
export function step(ride: Ride, steerRate: number, dt: number) {
	ride.steer = Math.max(-MAX_STEER, Math.min(MAX_STEER, ride.steer + steerRate * dt));
	const turn = Math.tan(ride.steer) / WHEELBASE;
	// Gravity tips the scooter further over; turning into the lean pushes it back up.
	const leanAcceleration =
		(GRAVITY * Math.sin(ride.lean) - SPEED * SPEED * turn * Math.cos(ride.lean)) / MASS_HEIGHT;
	ride.leanRate += leanAcceleration * dt;
	ride.lean += ride.leanRate * dt;
	ride.heading += SPEED * turn * dt;
	ride.x += SPEED * Math.sin(ride.heading) * dt;
	ride.z += SPEED * Math.cos(ride.heading) * dt;
}

export interface Policy {
	hidden: number[][]; // one row per hidden unit: [lean, tipping, steering, bias]
	output: number[][]; // one row per adjustment: [...hidden units, bias]
}

/** Run the network once and return the steering rate it chose. */
export function decide(ride: Ride, policy: Policy = weights) {
	const input = [ride.lean * 4, ride.leanRate, ride.steer * 4, 1];
	const dot = (row: number[], values: number[]) => row.reduce((sum, w, i) => sum + w * values[i], 0);
	const hidden = [...policy.hidden.map((row) => Math.tanh(dot(row, input))), 1];
	const scores = policy.output.map((row) => dot(row, hidden));
	return ADJUSTMENTS[scores.indexOf(Math.max(...scores))] * DECISIONS_PER_SECOND;
}
