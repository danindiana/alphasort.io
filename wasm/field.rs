#![no_std]

use core::panic::PanicInfo;

#[panic_handler]
fn panic(_info: &PanicInfo) -> ! {
    loop {}
}

const MAX_NODES: usize = 64;
const MAX_EDGES: usize = 180;
const MAX_SPARKS: usize = 36;
const MAX_WAVES: usize = 4;
const MAX_CURSOR_LINKS: usize = 6;

const NODE_STRIDE: usize = 6;   // x, y, charge, depth, vx, vy
const EDGE_STRIDE: usize = 5;   // x1, y1, x2, y2, intensity
const SPARK_STRIDE: usize = 6;  // x1, y1, x2, y2, progress, kind
const WAVE_STRIDE: usize = 4;   // cx, cy, radius, alpha
const CLINK_STRIDE: usize = 4;  // nx, ny, strength, kind

#[derive(Copy, Clone)]
struct Node {
    x: f32,
    y: f32,
    bx: f32,
    by: f32,
    vx: f32,
    vy: f32,
    charge: f32,
    cooldown: f32,
    depth: f32,
    phase: f32,
}

impl Node {
    const fn zero() -> Self {
        Self {
            x: 0.0, y: 0.0, bx: 0.0, by: 0.0,
            vx: 0.0, vy: 0.0, charge: 0.0, cooldown: 0.0,
            depth: 0.0, phase: 0.0,
        }
    }
}

#[derive(Copy, Clone)]
struct Spark {
    a: usize,
    b: usize,
    t: f32,
    speed: f32,
    kind: f32,
    active: bool,
}

impl Spark {
    const fn zero() -> Self {
        Self { a: 0, b: 0, t: 0.0, speed: 0.0, kind: 0.0, active: false }
    }
}

#[derive(Copy, Clone)]
struct Wave {
    cx: f32,
    cy: f32,
    r: f32,
    max_r: f32,
    active: bool,
}

impl Wave {
    const fn zero() -> Self {
        Self { cx: 0.0, cy: 0.0, r: 0.0, max_r: 0.0, active: false }
    }
}

struct World {
    w: f32,
    h: f32,
    time: f32,
    rng: u32,
    count: usize,
    target_px: f32,
    target_py: f32,
    px: f32,
    py: f32,
    pvx: f32,
    pvy: f32,
    p_strength: f32,
    p_active: bool,
    ambient_timer: f32,
    spark_speed_mult: f32,
    hysteresis: f32,
    nodes: [Node; MAX_NODES],
    sparks: [Spark; MAX_SPARKS],
    waves: [Wave; MAX_WAVES],
    out_nodes: [f32; MAX_NODES * NODE_STRIDE],
    out_edges: [f32; MAX_EDGES * EDGE_STRIDE],
    out_edges_len: usize,
    out_sparks: [f32; MAX_SPARKS * SPARK_STRIDE],
    out_sparks_len: usize,
    out_waves: [f32; MAX_WAVES * WAVE_STRIDE],
    out_waves_len: usize,
    out_clinks: [f32; MAX_CURSOR_LINKS * CLINK_STRIDE],
    out_clinks_len: usize,
}

static mut WORLD: World = World {
    w: 0.0,
    h: 0.0,
    time: 0.0,
    rng: 0,
    count: 0,
    target_px: 0.0,
    target_py: 0.0,
    px: 0.0,
    py: 0.0,
    pvx: 0.0,
    pvy: 0.0,
    p_strength: 0.0,
    p_active: false,
    ambient_timer: 0.0,
    spark_speed_mult: 0.0,
    hysteresis: 0.0,
    nodes: [Node::zero(); MAX_NODES],
    sparks: [Spark::zero(); MAX_SPARKS],
    waves: [Wave::zero(); MAX_WAVES],
    out_nodes: [0.0; MAX_NODES * NODE_STRIDE],
    out_edges: [0.0; MAX_EDGES * EDGE_STRIDE],
    out_edges_len: 0,
    out_sparks: [0.0; MAX_SPARKS * SPARK_STRIDE],
    out_sparks_len: 0,
    out_waves: [0.0; MAX_WAVES * WAVE_STRIDE],
    out_waves_len: 0,
    out_clinks: [0.0; MAX_CURSOR_LINKS * CLINK_STRIDE],
    out_clinks_len: 0,
};

#[inline]
fn next_rand(state: &mut u32) -> f32 {
    let mut x = *state;
    if x == 0 {
        x = 0x9E37_79B9;
    }
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    *state = x;
    ((x & 0x00FF_FFFF) as f32) * (1.0 / 16_777_216.0)
}

#[inline]
fn sqrtf(x: f32) -> f32 {
    if x <= 0.0 {
        return 0.0;
    }
    // Fast hardware-friendly Newton-Raphson sqrt using IEEE-754 initial guess
    let i = 0x1fbd1df5u32 + (x.to_bits() >> 1);
    let mut y = f32::from_bits(i);
    y = 0.5 * (y + x / y);
    y = 0.5 * (y + x / y);
    y = 0.5 * (y + x / y);
    y
}

#[inline]
fn sin_approx(mut x: f32) -> f32 {
    const TAU: f32 = 6.283185307;
    const PI: f32 = 3.141592654;
    x -= ((x + PI) / TAU) as i32 as f32 * TAU;
    if x < -PI {
        x += TAU;
    } else if x > PI {
        x -= TAU;
    }
    let y = 1.27323954 * x - 0.405284735 * x * if x < 0.0 { -x } else { x };
    0.225 * (y * if y < 0.0 { -y } else { y } - y) + y
}

#[inline]
fn cos_approx(x: f32) -> f32 {
    sin_approx(x + 1.570796327)
}

fn spawn_spark(w: &mut World, from: usize, to: usize, kind: f32) {
    if from == to || from >= w.count || to >= w.count {
        return;
    }
    for i in 0..MAX_SPARKS {
        if !w.sparks[i].active {
            let spd = 0.22 + next_rand(&mut w.rng) * 0.16;
            w.sparks[i] = Spark {
                a: from,
                b: to,
                t: 0.0,
                speed: spd,
                kind,
                active: true,
            };
            return;
        }
    }
}

fn fire_from_node(w: &mut World, idx: usize, max_dist: f32, max_fan: usize) {
    let nx = w.nodes[idx].x;
    let ny = w.nodes[idx].y;
    let max_d2 = max_dist * max_dist;
    let mut fired = 0usize;
    let start = ((w.rng as usize) ^ idx) % w.count.max(1);
    for step in 0..w.count {
        let j = (start + step) % w.count;
        if j == idx {
            continue;
        }
        let dx = w.nodes[j].x - nx;
        let dy = w.nodes[j].y - ny;
        let d2 = dx * dx + dy * dy;
        if d2 > 2200.0 && d2 < max_d2 {
            let kind = if next_rand(&mut w.rng) > 0.42 { 0.0 } else { 1.0 };
            spawn_spark(w, idx, j, kind);
            fired += 1;
            if fired >= max_fan {
                break;
            }
        }
    }
}

fn pack_outputs(w: &mut World) {
    for i in 0..w.count {
        let n = w.nodes[i];
        let o = i * NODE_STRIDE;
        w.out_nodes[o] = n.x;
        w.out_nodes[o + 1] = n.y;
        w.out_nodes[o + 2] = n.charge;
        w.out_nodes[o + 3] = n.depth;
        w.out_nodes[o + 4] = n.vx;
        w.out_nodes[o + 5] = n.vy;
    }

    // Spatial synaptic edges
    let link_dist = if w.w < 760.0 { 155.0 } else { 205.0 };
    let link_d2 = link_dist * link_dist;
    let mut ec = 0usize;
    'outer: for i in 0..w.count {
        let ni = w.nodes[i];
        for j in (i + 1)..w.count {
            let nj = w.nodes[j];
            let dx = nj.x - ni.x;
            let dy = nj.y - ni.y;
            let d2 = dx * dx + dy * dy;
            if d2 < link_d2 {
                let dist = sqrtf(d2);
                let prox = 1.0 - (dist / link_dist);
                let energy = 0.22 + 0.78 * (if ni.charge > nj.charge { ni.charge } else { nj.charge });
                let o = ec * EDGE_STRIDE;
                w.out_edges[o] = ni.x;
                w.out_edges[o + 1] = ni.y;
                w.out_edges[o + 2] = nj.x;
                w.out_edges[o + 3] = nj.y;
                w.out_edges[o + 4] = prox * energy;
                ec += 1;
                if ec >= MAX_EDGES {
                    break 'outer;
                }
            }
        }
    }
    w.out_edges_len = ec;

    // Active electric sparks
    let mut sc = 0usize;
    for i in 0..MAX_SPARKS {
        let s = w.sparks[i];
        if s.active && s.a < w.count && s.b < w.count {
            let na = w.nodes[s.a];
            let nb = w.nodes[s.b];
            let o = sc * SPARK_STRIDE;
            w.out_sparks[o] = na.x;
            w.out_sparks[o + 1] = na.y;
            w.out_sparks[o + 2] = nb.x;
            w.out_sparks[o + 3] = nb.y;
            w.out_sparks[o + 4] = s.t;
            w.out_sparks[o + 5] = s.kind;
            sc += 1;
        }
    }
    w.out_sparks_len = sc;

    // Active click waves
    let mut wc = 0usize;
    for i in 0..MAX_WAVES {
        let wv = w.waves[i];
        if wv.active {
            let alpha = 1.0 - (wv.r / wv.max_r);
            let o = wc * WAVE_STRIDE;
            w.out_waves[o] = wv.cx;
            w.out_waves[o + 1] = wv.cy;
            w.out_waves[o + 2] = wv.r;
            w.out_waves[o + 3] = if alpha > 0.0 { alpha } else { 0.0 };
            wc += 1;
        }
    }
    w.out_waves_len = wc;

    // Cursor magnetic filaments to nearest energized nodes (using hysteresis-smoothed pointer)
    let mut cc = 0usize;
    if w.p_strength > 0.02 {
        let c_dist = if w.w < 760.0 { 185.0 } else { 255.0 };
        let c_d2 = c_dist * c_dist;
        for i in 0..w.count {
            let n = w.nodes[i];
            let dx = n.x - w.px;
            let dy = n.y - w.py;
            let d2 = dx * dx + dy * dy;
            if d2 < c_d2 {
                let strg = (1.0 - sqrtf(d2) / c_dist) * w.p_strength;
                if cc < MAX_CURSOR_LINKS {
                    let o = cc * CLINK_STRIDE;
                    w.out_clinks[o] = n.x;
                    w.out_clinks[o + 1] = n.y;
                    w.out_clinks[o + 2] = strg;
                    w.out_clinks[o + 3] = if (i & 1) == 0 { 0.0 } else { 1.0 };
                    cc += 1;
                } else {
                    // Replace weakest link if current node is closer
                    let mut min_idx = 0usize;
                    let mut min_val = w.out_clinks[2];
                    for k in 1..MAX_CURSOR_LINKS {
                        let v = w.out_clinks[k * CLINK_STRIDE + 2];
                        if v < min_val {
                            min_val = v;
                            min_idx = k;
                        }
                    }
                    if strg > min_val {
                        let o = min_idx * CLINK_STRIDE;
                        w.out_clinks[o] = n.x;
                        w.out_clinks[o + 1] = n.y;
                        w.out_clinks[o + 2] = strg;
                        w.out_clinks[o + 3] = if (i & 1) == 0 { 0.0 } else { 1.0 };
                    }
                }
            }
        }
    }
    w.out_clinks_len = cc;
}

#[no_mangle]
pub extern "C" fn init(width: f32, height: f32, seed: u32) {
    unsafe {
        let w = &mut *core::ptr::addr_of_mut!(WORLD);
        w.w = if width > 64.0 { width } else { 1280.0 };
        w.h = if height > 64.0 { height } else { 800.0 };
        w.rng = if seed == 0 { 0xA1F5_0A71 } else { seed };
        w.time = 0.0;
        w.ambient_timer = 0.0;
        if w.spark_speed_mult <= 0.01 {
            w.spark_speed_mult = 0.72;
        }
        if w.hysteresis <= 0.001 {
            w.hysteresis = 0.68;
        }

        let cols: usize = if w.w < 680.0 { 5 } else if w.w < 1100.0 { 7 } else { 9 };
        let rows: usize = if w.h < 680.0 { 5 } else { 6 };
        let mut count = cols * rows;
        if count > MAX_NODES {
            count = MAX_NODES;
        }
        w.count = count;

        let cw = w.w / (cols as f32);
        let ch = w.h / (rows as f32);
        let mut idx = 0usize;
        for r in 0..rows {
            for c in 0..cols {
                if idx >= count {
                    break;
                }
                let jx = (next_rand(&mut w.rng) - 0.5) * cw * 0.62;
                let jy = (next_rand(&mut w.rng) - 0.5) * ch * 0.62;
                let bx = (c as f32 + 0.5) * cw + jx;
                let by = (r as f32 + 0.5) * ch + jy;
                let depth = 0.45 + next_rand(&mut w.rng) * 0.55;
                let phase = next_rand(&mut w.rng) * 6.283185;
                w.nodes[idx] = Node {
                    x: bx,
                    y: by,
                    bx,
                    by,
                    vx: 0.0,
                    vy: 0.0,
                    charge: next_rand(&mut w.rng) * 0.25,
                    cooldown: 0.0,
                    depth,
                    phase,
                };
                idx += 1;
            }
        }
        for i in 0..MAX_SPARKS {
            w.sparks[i].active = false;
        }
        for i in 0..MAX_WAVES {
            w.waves[i].active = false;
        }
        pack_outputs(w);
    }
}

#[no_mangle]
pub extern "C" fn resize(width: f32, height: f32) {
    unsafe {
        let w = &mut *core::ptr::addr_of_mut!(WORLD);
        if width < 64.0 || height < 64.0 || w.count == 0 {
            return;
        }
        let sx = width / w.w;
        let sy = height / w.h;
        w.w = width;
        w.h = height;
        for i in 0..w.count {
            w.nodes[i].bx *= sx;
            w.nodes[i].by *= sy;
            w.nodes[i].x *= sx;
            w.nodes[i].y *= sy;
        }
        pack_outputs(w);
    }
}

#[no_mangle]
pub extern "C" fn set_pointer(x: f32, y: f32, active: i32) {
    unsafe {
        let w = &mut *core::ptr::addr_of_mut!(WORLD);
        let is_active = active != 0;
        if is_active && w.p_strength < 0.01 {
            w.px = x;
            w.py = y;
        }
        w.target_px = x;
        w.target_py = y;
        w.p_active = is_active;
    }
}

#[no_mangle]
pub extern "C" fn trigger_wave(x: f32, y: f32) {
    unsafe {
        let w = &mut *core::ptr::addr_of_mut!(WORLD);
        let max_r = if w.w < 760.0 { 300.0 } else { 440.0 };
        for i in 0..MAX_WAVES {
            if !w.waves[i].active {
                w.waves[i] = Wave { cx: x, cy: y, r: 8.0, max_r, active: true };
                break;
            }
        }
        // Immediately excite closest node to click and cascade sparks
        let mut best = 0usize;
        let mut best_d2 = 1.0e12_f32;
        for i in 0..w.count {
            let dx = w.nodes[i].x - x;
            let dy = w.nodes[i].y - y;
            let d2 = dx * dx + dy * dy;
            if d2 < best_d2 {
                best_d2 = d2;
                best = i;
            }
        }
        if best < w.count && best_d2 < 320.0 * 320.0 {
            w.nodes[best].charge = 1.0;
            w.nodes[best].cooldown = 0.45;
            fire_from_node(w, best, 240.0, 3);
        }
    }
}

#[no_mangle]
pub extern "C" fn step(raw_dt: f32) {
    unsafe {
        let w = &mut *core::ptr::addr_of_mut!(WORLD);
        let dt = if raw_dt < 0.001 {
            0.016
        } else if raw_dt > 0.05 {
            0.05
        } else {
            raw_dt
        };
        w.time += dt;
        w.ambient_timer += dt;

        // Hysteresis-smoothed pointer follow controlled live by w.hysteresis (0.0 snappy .. 1.0 liquid lag)
        let h = w.hysteresis;
        let p_stiff = 34.0 - h * 26.5; // 34.0 -> 7.5
        let p_damp_k = 9.2 - h * 5.2;  // 9.2 -> 4.0
        if w.p_active {
            w.p_strength += dt * (3.6 - h * 1.4);
            if w.p_strength > 1.0 {
                w.p_strength = 1.0;
            }
            let pax = (w.target_px - w.px) * p_stiff;
            let pay = (w.target_py - w.py) * p_stiff;
            let pdamp = 1.0 - (p_damp_k * dt);
            let pdamp_c = if pdamp < 0.38 { 0.38 } else { pdamp };
            w.pvx = (w.pvx + pax * dt) * pdamp_c;
            w.pvy = (w.pvy + pay * dt) * pdamp_c;
            w.px += w.pvx * dt;
            w.py += w.pvy * dt;
        } else {
            w.p_strength -= dt * (1.7 - h * 0.85);
            if w.p_strength < 0.0 {
                w.p_strength = 0.0;
            }
            let coast = 0.86 + h * 0.08;
            w.pvx *= coast;
            w.pvy *= coast;
            w.px += w.pvx * dt;
            w.py += w.pvy * dt;
        }

        // Advance shockwaves scaled subtly with spark speed
        let wave_spd = 135.0 + 45.0 * w.spark_speed_mult;
        for wi in 0..MAX_WAVES {
            if w.waves[wi].active {
                w.waves[wi].r += wave_spd * dt;
                if w.waves[wi].r >= w.waves[wi].max_r {
                    w.waves[wi].active = false;
                }
            }
        }

        let pointer_r = if w.w < 760.0 { 200.0 } else { 275.0 };
        let pointer_r2 = pointer_r * pointer_r;
        let pointer_speed = sqrtf(w.pvx * w.pvx + w.pvy * w.pvy);

        for i in 0..w.count {
            let mut n = w.nodes[i];
            if n.cooldown > 0.0 {
                n.cooldown -= dt;
                if n.cooldown < 0.0 {
                    n.cooldown = 0.0;
                }
            }

            // Gentle organic drift around home anchor
            let tx = n.bx + cos_approx(w.time * 0.34 + n.phase) * 16.0 * n.depth;
            let ty = n.by + sin_approx(w.time * 0.29 + n.phase * 1.3) * 14.0 * n.depth;

            // Softer spring return for smooth hysteresis settle
            let mut ax = (tx - n.x) * 1.95;
            let mut ay = (ty - n.y) * 1.95;

            // Mouse electromagnetic field: gentle orbital pull + trailing inertia + synaptic charge
            if w.p_strength > 0.02 {
                let dx = w.px - n.x;
                let dy = w.py - n.y;
                let d2 = dx * dx + dy * dy;
                if d2 < pointer_r2 && d2 > 4.0 {
                    let dist = sqrtf(d2);
                    let falloff = (1.0 - dist / pointer_r) * w.p_strength;
                    let nx = dx / dist;
                    let ny = dy / dist;

                    let radial = if dist > 62.0 { 66.0 * falloff * n.depth } else { -105.0 * (1.0 - dist / 62.0) * w.p_strength };
                    ax += nx * radial + w.pvx * falloff * 0.45;
                    ay += ny * radial + w.pvy * falloff * 0.45;

                    let boost = falloff * (0.75 + pointer_speed * 0.004) * dt * 2.1;
                    n.charge += boost;
                    if n.charge > 1.0 {
                        n.charge = 1.0;
                    }
                }
            }

            // Wavefront excitation
            for wi in 0..MAX_WAVES {
                let wv = w.waves[wi];
                if !wv.active {
                    continue;
                }
                let dx = n.x - wv.cx;
                let dy = n.y - wv.cy;
                let dist = sqrtf(dx * dx + dy * dy);
                let band = dist - wv.r;
                if band > -26.0 && band < 26.0 {
                    let strg = 1.0 - (if band < 0.0 { -band } else { band }) / 26.0;
                    if dist > 1.0 {
                        ax += (dx / dist) * 145.0 * strg;
                        ay += (dy / dist) * 145.0 * strg;
                    }
                    n.charge += strg * 0.78;
                    if n.charge > 1.0 {
                        n.charge = 1.0;
                    }
                }
            }

            // Integrate damped velocity (smoother glide / hysteresis)
            let damp = 1.0 - (2.7 * dt);
            let damp_c = if damp < 0.55 { 0.55 } else { damp };
            n.vx = (n.vx + ax * dt) * damp_c;
            n.vy = (n.vy + ay * dt) * damp_c;
            n.x += n.vx * dt;
            n.y += n.vy * dt;

            // Slower membrane charge decay for smooth trailing glow
            n.charge -= 0.34 * dt;
            if n.charge < 0.0 {
                n.charge = 0.0;
            }

            w.nodes[i] = n;
        }

        // Threshold synaptic firing (action potential sparks)
        for i in 0..w.count {
            if w.nodes[i].charge > 0.78 && w.nodes[i].cooldown <= 0.0 {
                w.nodes[i].cooldown = 1.05 + next_rand(&mut w.rng) * 0.85;
                fire_from_node(w, i, 215.0, 2);
            }
        }

        // Periodic ambient neural spark even when cursor is still
        if w.ambient_timer > 1.25 && w.count > 1 {
            w.ambient_timer = 0.0;
            let idx = (next_rand(&mut w.rng) * (w.count as f32)) as usize % w.count;
            w.nodes[idx].charge = 0.82;
            w.nodes[idx].cooldown = 1.25;
            fire_from_node(w, idx, 210.0, 1);
        }

        // Advance active sparks scaled live by w.spark_speed_mult
        let smult = w.spark_speed_mult;
        for i in 0..MAX_SPARKS {
            if w.sparks[i].active {
                w.sparks[i].t += w.sparks[i].speed * smult * dt;
                if w.sparks[i].t >= 1.0 {
                    let target = w.sparks[i].b;
                    w.sparks[i].active = false;
                    if target < w.count {
                        let c = w.nodes[target].charge + 0.52;
                        w.nodes[target].charge = if c > 1.0 { 1.0 } else { c };
                    }
                }
            }
        }

        pack_outputs(w);
    }
}

#[no_mangle]
pub extern "C" fn node_count() -> usize {
    unsafe { (*core::ptr::addr_of!(WORLD)).count }
}

#[no_mangle]
pub extern "C" fn nodes_ptr() -> *const f32 {
    unsafe { (*core::ptr::addr_of!(WORLD)).out_nodes.as_ptr() }
}

#[no_mangle]
pub extern "C" fn edges_ptr() -> *const f32 {
    unsafe { (*core::ptr::addr_of!(WORLD)).out_edges.as_ptr() }
}

#[no_mangle]
pub extern "C" fn edges_len() -> usize {
    unsafe { (*core::ptr::addr_of!(WORLD)).out_edges_len }
}

#[no_mangle]
pub extern "C" fn sparks_ptr() -> *const f32 {
    unsafe { (*core::ptr::addr_of!(WORLD)).out_sparks.as_ptr() }
}

#[no_mangle]
pub extern "C" fn sparks_len() -> usize {
    unsafe { (*core::ptr::addr_of!(WORLD)).out_sparks_len }
}

#[no_mangle]
pub extern "C" fn waves_ptr() -> *const f32 {
    unsafe { (*core::ptr::addr_of!(WORLD)).out_waves.as_ptr() }
}

#[no_mangle]
pub extern "C" fn waves_len() -> usize {
    unsafe { (*core::ptr::addr_of!(WORLD)).out_waves_len }
}

#[no_mangle]
pub extern "C" fn cursor_links_ptr() -> *const f32 {
    unsafe { (*core::ptr::addr_of!(WORLD)).out_clinks.as_ptr() }
}

#[no_mangle]
pub extern "C" fn cursor_links_len() -> usize {
    unsafe { (*core::ptr::addr_of!(WORLD)).out_clinks_len }
}

#[no_mangle]
pub extern "C" fn pointer_x() -> f32 {
    unsafe { (*core::ptr::addr_of!(WORLD)).px }
}

#[no_mangle]
pub extern "C" fn pointer_y() -> f32 {
    unsafe { (*core::ptr::addr_of!(WORLD)).py }
}

#[no_mangle]
pub extern "C" fn pointer_strength() -> f32 {
    unsafe { (*core::ptr::addr_of!(WORLD)).p_strength }
}

#[no_mangle]
pub extern "C" fn set_spark_speed(mult: f32) {
    unsafe {
        let w = &mut *core::ptr::addr_of_mut!(WORLD);
        w.spark_speed_mult = if mult < 0.15 {
            0.15
        } else if mult > 2.5 {
            2.5
        } else {
            mult
        };
    }
}

#[no_mangle]
pub extern "C" fn set_hysteresis(amount: f32) {
    unsafe {
        let w = &mut *core::ptr::addr_of_mut!(WORLD);
        w.hysteresis = if amount < 0.0 {
            0.0
        } else if amount > 1.0 {
            1.0
        } else {
            amount
        };
    }
}
