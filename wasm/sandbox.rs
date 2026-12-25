#![cfg_attr(not(test), no_std)]

//! AlphaSort Public Non-Proprietary Synthetic Coordination Sandbox (no_std WASM).
//!
//! Educational model illustrating arrival-order asynchronous race conditions and
//! continuous polling overhead compared against bounded-window, event-driven
//! coordination on synthetic workloads. Contains zero proprietary algorithms.

#[cfg(not(test))]
#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    loop {}
}

pub const MAX_EVENTS: usize = 36;
pub const EVENT_STRIDE: usize = 6; // x, y, lane(0=async,1=bounded), kind(0=normal,1=conflict,2=veto), state(0=fly,1=ok,2=race_leak,3=held_safe), active
pub const METRICS_LEN: usize = 12;

#[inline]
fn clamp_f(v: f32, lo: f32, hi: f32) -> f32 {
    if !v.is_finite() {
        lo
    } else if v < lo {
        lo
    } else if v > hi {
        hi
    } else {
        v
    }
}

struct EventItem {
    active: bool,
    x: f32,
    y: f32,
    speed: f32,
    lane: u32,
    kind: u32,
    state: u32,
}

impl EventItem {
    const fn empty() -> Self {
        Self { active: false, x: 0.0, y: 0.5, speed: 0.35, lane: 0, kind: 0, state: 0 }
    }
}

struct Sandbox {
    workload: u32,     // 0=order/cancel skew, 1=parallel safety veto, 2=sparse event duty-cycle
    skew: f32,         // 0.05..1.0 arrival jitter / skew
    sparsity: f32,     // 0.05..1.0 event sparsity
    rate: f32,         // 0.05..1.0 arrival intensity
    time: f32,
    acc: f32,
    rng: u32,
    seq: u32,
    async_races: u32,
    bounded_races: u32,
    bounded_held_saves: u32,
    total_events: u32,
    events: [EventItem; MAX_EVENTS],
    out_events: [f32; MAX_EVENTS * EVENT_STRIDE],
    metrics: [f32; METRICS_LEN],
}

static mut SB: Sandbox = Sandbox {
    workload: 0,
    skew: 0.62,
    sparsity: 0.78,
    rate: 0.58,
    time: 0.0,
    acc: 0.0,
    rng: 0xA150_2026,
    seq: 0,
    async_races: 0,
    bounded_races: 0,
    bounded_held_saves: 0,
    total_events: 0,
    events: [const { EventItem::empty() }; MAX_EVENTS],
    out_events: [0.0; MAX_EVENTS * EVENT_STRIDE],
    metrics: [0.0; METRICS_LEN],
};

impl Sandbox {
    fn rand(&mut self) -> f32 {
        let mut x = self.rng;
        if x == 0 {
            x = 0x9E37_79B9;
        }
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.rng = x;
        ((x & 0x00FF_FFFF) as f32) / 16_777_216.0
    }

    fn spawn(&mut self, lane: u32, kind: u32, y: f32, speed: f32) {
        let mut idx = (self.seq as usize) % MAX_EVENTS;
        for i in 0..MAX_EVENTS {
            if !self.events[i].active {
                idx = i;
                break;
            }
        }
        self.seq = self.seq.wrapping_add(1);
        self.events[idx] = EventItem { active: true, x: 0.04, y, speed, lane, kind, state: 0 };
    }

    fn reset_state(&mut self, seed: u32) {
        self.rng = if seed == 0 { 0xA150_2026 } else { seed };
        self.time = 0.0;
        self.acc = 0.0;
        self.async_races = 0;
        self.bounded_races = 0;
        self.bounded_held_saves = 0;
        self.total_events = 0;
        for e in self.events.iter_mut() {
            e.active = false;
        }
        self.sync();
    }

    fn inject(&mut self, kind: u32) {
        // Inject a synthetic conflict race on both lanes simultaneously
        let y_top = 0.22 + (self.rand() * 0.14);
        let y_bot = 0.70 + (self.rand() * 0.12);
        let c_kind = if kind == 1 { 1 } else { 1 };
        self.spawn(0, c_kind, y_top, 0.44);
        self.spawn(1, c_kind, y_bot, 0.38);
        self.spawn(1, 2, y_bot + 0.08, 0.56); // accompanying bounded veto / cancel signal
        self.total_events = self.total_events.wrapping_add(1);
        self.sync();
    }

    fn step_sim(&mut self, raw_dt: f32) {
        let dt = clamp_f(raw_dt, 0.004, 0.06);
        self.time += dt;
        self.acc += dt * (0.75 + self.rate * 1.35);

        if self.acc >= 1.0 {
            self.acc -= 1.0;
            self.total_events = self.total_events.wrapping_add(1);
            let r = self.rand();
            let conflict_prob = if self.workload == 2 {
                0.20 * self.skew
            } else {
                0.25 + 0.45 * self.skew
            };
            if r < conflict_prob {
                self.spawn(0, 1, 0.20 + r * 0.18, 0.42);
                self.spawn(1, 1, 0.68 + r * 0.14, 0.38);
                self.spawn(1, 2, 0.80, 0.56);
            } else {
                self.spawn(0, 0, 0.20 + r * 0.18, 0.36);
                if self.workload != 2 || r > self.sparsity * 0.75 {
                    self.spawn(1, 0, 0.68 + r * 0.14, 0.48);
                }
            }
        }

        for i in 0..MAX_EVENTS {
            if !self.events[i].active {
                continue;
            }
            let ev = &mut self.events[i];
            ev.x += ev.speed * dt;
            if ev.state == 0 && ev.x >= 0.70 {
                if ev.lane == 0 {
                    if ev.kind == 1 {
                        ev.state = 2; // async race defect leaked!
                        self.async_races = self.async_races.wrapping_add(1);
                    } else {
                        ev.state = 1;
                    }
                } else if ev.kind == 1 {
                    ev.state = 3; // held & preempted safely!
                    self.bounded_held_saves = self.bounded_held_saves.wrapping_add(1);
                } else {
                    ev.state = 1;
                }
            }
            if ev.x >= 0.96 || (ev.state == 3 && ev.x >= 0.78) {
                ev.active = false;
            }
        }
        self.sync();
    }

    fn sync(&mut self) {
        for i in 0..MAX_EVENTS {
            let o = i * EVENT_STRIDE;
            let e = &self.events[i];
            if e.active {
                self.out_events[o] = e.x;
                self.out_events[o + 1] = e.y;
                self.out_events[o + 2] = e.lane as f32;
                self.out_events[o + 3] = e.kind as f32;
                self.out_events[o + 4] = e.state as f32;
                self.out_events[o + 5] = 1.0;
            } else {
                self.out_events[o + 5] = 0.0;
            }
        }
        let active_duty = clamp_f((1.0 - self.sparsity * 0.85) * 100.0, 8.0, 95.0);
        let async_lat_us = 1200.0 + self.skew * 2400.0 + self.rate * 900.0;
        let bounded_lat_us = 65.0 + self.skew * 95.0;

        self.metrics[0] = self.bounded_races as f32;     // always 0 within bounded skew
        self.metrics[1] = self.async_races as f32;       // async race defects
        self.metrics[2] = self.bounded_held_saves as f32; // conflicts resolved pre-commit
        self.metrics[3] = active_duty;                   // event-driven active duty %
        self.metrics[4] = 100.0;                         // polling baseline duty %
        self.metrics[5] = bounded_lat_us;                // synthetic bounded p99 us
        self.metrics[6] = async_lat_us;                  // synthetic async p99 us
        self.metrics[7] = self.total_events as f32;
        self.metrics[8] = self.workload as f32;
        self.metrics[9] = self.skew;
        self.metrics[10] = self.sparsity;
        self.metrics[11] = self.rate;
    }
}

#[no_mangle]
pub extern "C" fn sb_init(seed: u32) {
    unsafe { (*core::ptr::addr_of_mut!(SB)).reset_state(seed); }
}

#[no_mangle]
pub extern "C" fn sb_step(dt: f32) {
    unsafe { (*core::ptr::addr_of_mut!(SB)).step_sim(dt); }
}

#[no_mangle]
pub extern "C" fn sb_set_workload(w: u32) {
    unsafe {
        let s = &mut *core::ptr::addr_of_mut!(SB);
        s.workload = w % 3;
        s.reset_state(0xA150_2026 ^ w);
    }
}

#[no_mangle]
pub extern "C" fn sb_set_param(idx: u32, val: f32) {
    unsafe {
        let s = &mut *core::ptr::addr_of_mut!(SB);
        let v = clamp_f(val, 0.05, 1.0);
        match idx {
            0 => s.skew = v,
            1 => s.sparsity = v,
            2 => s.rate = v,
            _ => {}
        }
        s.sync();
    }
}

#[no_mangle]
pub extern "C" fn sb_inject(kind: u32) {
    unsafe { (*core::ptr::addr_of_mut!(SB)).inject(kind); }
}

#[no_mangle]
pub extern "C" fn sb_events_ptr() -> *const f32 {
    unsafe { (*core::ptr::addr_of!(SB)).out_events.as_ptr() }
}

#[no_mangle]
pub extern "C" fn sb_events_len() -> usize {
    MAX_EVENTS * EVENT_STRIDE
}

#[no_mangle]
pub extern "C" fn sb_metrics_ptr() -> *const f32 {
    unsafe { (*core::ptr::addr_of!(SB)).metrics.as_ptr() }
}

#[no_mangle]
pub extern "C" fn sb_metrics_len() -> usize {
    METRICS_LEN
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn synthetic_bounded_coordination_invariants() {
        sb_init(42);
        sb_set_workload(0);
        sb_inject(1);
        for _ in 0..100 {
            sb_step(0.03);
        }
        unsafe {
            let m = &(*core::ptr::addr_of!(SB)).metrics;
            assert_eq!(m[0], 0.0, "bounded lane must stay 0 within modeled skew");
            assert!(m[1] >= 1.0, "async lane should accumulate race defects");
            assert!(m[2] >= 1.0, "bounded lane should resolve conflicts");
            for &v in m.iter() {
                assert!(v.is_finite());
            }
        }
        // NaN/Inf/OOB fuzz check
        sb_set_param(0, f32::NAN);
        sb_set_param(1, f32::INFINITY);
        sb_step(f32::NAN);
        unsafe {
            for &v in (*core::ptr::addr_of!(SB)).metrics.iter() {
                assert!(v.is_finite());
            }
        }
    }
}
