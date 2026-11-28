import * as THREE from './vendor/three.module.js';
const $ = (s) => document.querySelector(s), canvas = $('#game');
const menuMarkup = $('#overlay .panel').innerHTML;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#94d6e9');
scene.fog = new THREE.Fog('#b8dfdf', 180, 480);
const camera = new THREE.PerspectiveCamera(58, 16 / 9, .1, 1000);
scene.add(new THREE.HemisphereLight('#e8f8ff', '#567a53', 2));
const sun = new THREE.DirectionalLight('#fff2d2', 2);
sun.position.set(-50, 100, 20);
scene.add(sun);
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...extra });
const asphalt = mat('#566878'), stripe = mat('#f5efd9'), red = mat('#f36e65'), grass = mat('#77b86d'), dark = mat('#253b4a');
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), grass);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -.22;
scene.add(ground);
// Original closed courses, sampled for road geometry, collision and progress.
const tracks = [
    { name: 'Sunset Circuit', ground: '#77b86d', sky: '#94d6e9', points: [[-115, -42], [-104, -94], [-45, -116], [25, -104], [88, -122], [130, -90], [120, -30], [68, 0], [92, 47], [70, 99], [8, 112], [-38, 78], [-88, 95], [-132, 65], [-135, 12]], hazard: 'cone' },
    { name: 'Copper Canyon', ground: '#c89466', sky: '#f6cba2', points: [[-130, -40], [-115, -110], [-45, -125], [0, -75], [50, -115], [120, -105], [145, -40], [100, 10], [135, 70], [80, 120], [15, 90], [-35, 125], [-115, 95], [-145, 25]], hazard: 'boulder' },
    { name: 'Moonlight Harbor', ground: '#648b87', sky: '#9caed2', points: [[-125, -65], [-75, -115], [-10, -120], [45, -80], [100, -115], [145, -60], [110, -5], [145, 50], [95, 110], [30, 120], [-10, 65], [-70, 110], [-135, 75], [-100, 10]], hazard: 'sweeper' }
];
const SAMPLES = 480, width = 16;
let selectedTrack = 0, course, path, tangents, seglen, obstacles = [];
// A closed, original circuit. The sampled centerline is also used for progress and AI.
function side(i) { let t = tangents[(i + SAMPLES) % SAMPLES]; return new THREE.Vector3(t.z, 0, -t.x); }
function ribbon(inner, outer, material, y = .02) { const verts = [], inds = []; for (let i = 0; i <= SAMPLES; i++) {
    let j = i % SAMPLES, p = path[j], n = side(j);
    for (let w of [inner, outer])
        verts.push(p.x + n.x * w, y, p.z + n.z * w);
    if (i < SAMPLES) {
        let a = i * 2;
        inds.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
} let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(inds); g.computeVertexNormals(); let m = new THREE.Mesh(g, material); m.material.side = THREE.DoubleSide; course.add(m); }
function box(w, h, d, material, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); course.add(m); return m; }
function buildCourse() {
    if (course) {
        scene.remove(course);
        course.traverse(o => { if (o.geometry)
            o.geometry.dispose(); });
    }
    course = new THREE.Group();
    scene.add(course);
    let cfg = tracks[selectedTrack], curve = new THREE.CatmullRomCurve3(cfg.points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
    path = Array.from({ length: SAMPLES }, (_, i) => curve.getPointAt(i / SAMPLES));
    tangents = Array.from({ length: SAMPLES }, (_, i) => curve.getTangentAt(i / SAMPLES).normalize());
    seglen = curve.getLength() / SAMPLES;
    ground.material.color.set(cfg.ground);
    scene.background.set(cfg.sky);
    scene.fog.color.set(cfg.sky);
    ribbon(-width / 2, width / 2, asphalt);
    ribbon(-8.7, -8, red, .04);
    ribbon(8, 8.7, red, .04);
    ribbon(-8, -7.8, stripe, .05);
    ribbon(7.8, 8, stripe, .05);
    for (let i = 0; i < SAMPLES; i += 8) {
        const p = path[i], t = tangents[i];
        let m = box(.16, .03, 2.5, stripe, p.x, .06, p.z);
        m.rotation.y = Math.atan2(t.x, t.z);
    }
    // Checkered start line.
    for (let i = 0; i < 8; i++) {
        let p = path[0], n = side(0), t = tangents[0], m = box(2, .05, 1.8, i % 2 ? dark : stripe, p.x + n.x * (i - 3.5) * 2, .08, p.z + n.z * (i - 3.5) * 2);
        m.rotation.y = Math.atan2(t.x, t.z);
    }
    // Procedural scenery and guard posts.
    const trunk = mat('#8e6549'), leaf = mat('#4a9865'), leaf2 = mat('#63a664');
    for (let i = 0; i < SAMPLES; i += 12) {
        for (let sign of [-1, 1]) {
            const p = path[i], n = side(i), x = p.x + n.x * sign * 10, z = p.z + n.z * sign * 10;
            box(.35, 1.2, .35, stripe, x, .6, z);
        }
    }
    for (let i = 0; i < 80; i++) {
        let a = i * 2.399, r = 175 + (i % 5) * 26, x = Math.cos(a) * r, z = Math.sin(a) * r;
        const tree = new THREE.Group();
        let tr = new THREE.Mesh(new THREE.CylinderGeometry(.5, .7, 4, 6), trunk);
        tr.position.y = 2;
        tree.add(tr);
        let top = new THREE.Mesh(new THREE.ConeGeometry(3.3, 8, 7), i % 2 ? leaf : leaf2);
        top.position.y = 7;
        tree.add(top);
        tree.position.set(x, 0, z);
        course.add(tree);
    }
    createObstacles();
}
function kart(color) { let g = new THREE.Group(), body = mat(color), tire = mat('#1f2935'), skin = mat('#f0bd93'); let chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, .55, 3), body); chassis.position.y = .8; g.add(chassis); let nose = new THREE.Mesh(new THREE.BoxGeometry(1.75, .35, .7), body); nose.position.set(0, .75, 1.6); g.add(nose); for (let x of [-1.15, 1.15])
    for (let z of [-1, 1]) {
        let wheel = new THREE.Mesh(new THREE.CylinderGeometry(.48, .48, .38, 12), tire);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, .48, z);
        g.add(wheel);
    } let head = new THREE.Mesh(new THREE.SphereGeometry(.52, 12, 8), skin); head.position.set(0, 1.8, -.1); g.add(head); let cap = new THREE.Mesh(new THREE.SphereGeometry(.54, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), body); cap.position.set(0, 1.83, -.1); g.add(cap); scene.add(g); return g; }
const keys = { left: false, right: false, gas: false, brake: false, drift: false };
let player, rivals = [], pickups = [], hazards = [], projectiles = [], state = 'title', countdown = 0, time = 0, last = 0, prevDrift = false, notice = '', noticeTime = 0, startHeld = null;
const colors = ['#f57b54', '#f2bf4d', '#78cfbf', '#b38be6', '#ec7ba7', '#5da8ed', '#c4d967', '#f6a470', '#7bcf89', '#d982c8', '#79cbdc'];
function point(i, lane = 0) { let j = ((Math.round(i) % SAMPLES) + SAMPLES) % SAMPLES; return path[j].clone().addScaledVector(side(j), lane); }
function angleFor(i) { let t = tangents[((Math.round(i) % SAMPLES) + SAMPLES) % SAMPLES]; return Math.atan2(t.x, t.z); }
function nearest(pos, hint) { let best = hint, bestD = Infinity; for (let d = -18; d <= 18; d++) {
    let j = (hint + d + SAMPLES) % SAMPLES, v = path[j], dd = (v.x - pos.x) ** 2 + (v.z - pos.z) ** 2;
    if (dd < bestD) {
        bestD = dd;
        best = j;
    }
} return { index: best, distance: Math.sqrt(bestD), offset: pos.clone().sub(path[best]).dot(side(best)) }; }
function createObstacles() { obstacles = []; let kind = tracks[selectedTrack].hazard; for (let i = 95; i < 460; i += 85) {
    let mesh;
    if (kind === 'cone') {
        mesh = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.8, 8), mat('#ff9d3d'));
    }
    else if (kind === 'boulder') {
        mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 0), mat('#8b5b4e'));
    }
    else {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 1.4), mat('#f05d73'));
    }
    mesh.position.copy(point(i, 0));
    mesh.position.y = 1.3;
    course.add(mesh);
    obstacles.push({ mesh, index: i, phase: i * .1, kind });
} }
function updateObstacles(dt) { for (let o of obstacles) {
    let lane = o.kind === 'cone' ? Math.sin(o.phase) * 3.6 : Math.sin(time * (o.kind === 'boulder' ? 1.2 : .8) + o.phase) * 5.1;
    o.mesh.position.copy(point(o.index, lane));
    o.mesh.position.y = 1.3;
    o.mesh.rotation.y += dt * (o.kind === 'sweeper' ? 2 : .4);
    if (!player.obstacleCooldown && o.mesh.position.distanceTo(player.pos) < 2.5) {
        player.obstacleCooldown = 1.5;
        player.spin = 1;
        player.speed *= .35;
        player.coins = Math.max(0, player.coins - 2);
        say('OBSTACLE HIT!');
    }
    for (let r of rivals) {
        if (r.obstacleCooldown <= 0 && o.mesh.position.distanceTo(point(r.progress, r.lane)) < 2.5) {
            r.obstacleCooldown = 1.5;
            r.hit = 1.4;
            r.speed *= .5;
        }
    }
} }
function createPickups() { for (let p of pickups)
    scene.remove(p.mesh); pickups = []; for (let i = 45; i < SAMPLES; i += 80) {
    for (let lane of [-5, 0, 5]) {
        let m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat('#69dbee', { transparent: true, opacity: .8, emissive: '#2a829b', emissiveIntensity: .5 }));
        m.position.copy(point(i, lane));
        m.position.y = 1.5;
        scene.add(m);
        pickups.push({ mesh: m, index: i, lane, type: 'box', cool: 0 });
    }
    for (let j = 12; j <= 30; j += 9) {
        let m = new THREE.Mesh(new THREE.TorusGeometry(.65, .2, 8, 16), mat('#ffca4c', { metalness: .4 }));
        m.position.copy(point(i + j, 0));
        m.position.y = 1.3;
        scene.add(m);
        pickups.push({ mesh: m, index: i + j, lane: 0, type: 'coin', cool: 0 });
    }
} }
function reset() { if (player)
    scene.remove(player.mesh); for (let r of rivals)
    scene.remove(r.mesh); for (let h of hazards)
    scene.remove(h.mesh); for (let p of projectiles)
    scene.remove(p.mesh); hazards = []; projectiles = []; buildCourse(); createPickups(); let pos = point(SAMPLES - 3, 0); player = { mesh: kart('#f25c68'), pos, angle: angleFor(SAMPLES - 3), speed: 0, index: SAMPLES - 3, progress: -3, coins: 0, items: [null, null], active: 0, obstacleCooldown: 0, charge: 0, boost: 0, spin: 0, offroadTime: 0 }; rivals = colors.map((c, i) => { let progress = -8 - i * 5, lane = (i % 3 - 1) * 3; return { mesh: kart(c), progress, lane, speed: 0, hit: 0, phase: i * 1.7, itemTimer: 6 + i * .9, obstacleCooldown: 0 }; }); countdown = 3.5; time = 0; startHeld = null; prevDrift = false; state = 'countdown'; $('#overlay').hidden = true; $('#hud').hidden = false; $('#touch').hidden = !matchMedia('(pointer: coarse)').matches; updateMeshes(); }
function say(s) { notice = s; noticeTime = 1.8; }
function rank() { return 1 + rivals.filter(r => r.progress > player.progress).length; }
function itemName() { return player.items[player.active] || '—'; }
function switchItem() { if (state !== 'race')
    return; player.active = 1 - player.active; say('SLOT ' + (player.active + 1) + ' SELECTED'); }
function launchProjectile(type) { let target = type === 'SEEKER' ? rivals.filter(r => r.progress > player.progress && r.progress - player.progress < 100).sort((a, b) => a.progress - b.progress)[0] : null; let mesh = new THREE.Mesh(type === 'SEEKER' ? new THREE.IcosahedronGeometry(.85, 1) : new THREE.ConeGeometry(.7, 2.2, 8), mat(type === 'SEEKER' ? '#52e4ff' : '#ff8c43', { emissive: type === 'SEEKER' ? '#147c9a' : '#993b11', emissiveIntensity: .6 })); let direction = new THREE.Vector3(Math.sin(player.angle), 0, Math.cos(player.angle)); mesh.position.copy(player.pos).addScaledVector(direction, 2.4); mesh.position.y = 1; scene.add(mesh); projectiles.push({ mesh, direction, target, life: 5, type }); say(type === 'SEEKER' ? (target ? 'SEEKER LOCKED!' : 'SEEKER FIRED!') : 'DART FIRED!'); }
function useItem() { if (state !== 'race' || !player.items[player.active])
    return; let item = player.items[player.active]; player.items[player.active] = null; if (player.items[1 - player.active])
    player.active = 1 - player.active; if (item === 'BOOST') {
    player.boost = 1.6;
    say('BOOST!');
}
else if (item === 'PEEL') {
    let m = new THREE.Mesh(new THREE.ConeGeometry(.7, 1.2, 5), mat('#ffdb54'));
    m.position.copy(player.pos).add(new THREE.Vector3(-Math.sin(player.angle) * 3, .6, -Math.cos(player.angle) * 3));
    scene.add(m);
    hazards.push({ mesh: m, life: 25 });
    say('PEEL DROPPED');
}
else if (item === 'DART' || item === 'SEEKER')
    launchProjectile(item); }
function updateProjectiles(dt) { for (let p of projectiles) {
    p.life -= dt;
    if (p.target) {
        let desired = point(p.target.progress, p.target.lane).sub(p.mesh.position).setY(0).normalize();
        p.direction.lerp(desired, Math.min(1, dt * 2.4)).normalize();
    }
    let old = p.mesh.position.clone();
    p.mesh.position.addScaledVector(p.direction, 44 * dt);
    p.mesh.rotation.y = Math.atan2(p.direction.x, p.direction.z);
    p.mesh.rotation.x = p.type === 'DART' ? Math.PI / 2 : 0;
    for (let r of rivals) {
        let target = point(r.progress, r.lane).setY(1), travel = p.mesh.position.clone().sub(old), den = travel.lengthSq(), t = den ? Math.max(0, Math.min(1, target.clone().sub(old).dot(travel) / den)) : 0;
        if (target.distanceTo(old.clone().addScaledVector(travel, t)) < 1.8) {
            r.hit = 1.8;
            r.speed *= .45;
            p.life = 0;
            say(p.type + ' HIT!');
            break;
        }
    }
} projectiles = projectiles.filter(p => { if (p.life <= 0) {
    scene.remove(p.mesh);
    p.mesh.geometry.dispose();
    p.mesh.material.dispose();
    return false;
} return true; }); }
function recover() { if (!player || !['race', 'paused'].includes(state))
    return; let near = nearest(player.pos, player.index); player.pos.copy(point(near.index, 0)); player.angle = angleFor(near.index); player.speed = 8; player.offroadTime = 0; say('BACK ON TRACK!'); }
function update(dt) {
    if (!player)
        return;
    if (state === 'countdown') {
        countdown -= dt;
        if (keys.gas && startHeld === null)
            startHeld = countdown;
        if (countdown <= 0) {
            state = 'race';
            if (startHeld !== null && startHeld < 2.5 && startHeld > .35) {
                player.boost = 1.5;
                say('ROCKET START!');
            }
            else if (startHeld !== null && startHeld >= 2.5) {
                player.spin = .7;
                say('TOO EARLY!');
            }
        }
        return;
    }
    if (state !== 'race')
        return;
    time += dt;
    noticeTime -= dt;
    player.boost = Math.max(0, player.boost - dt);
    player.spin = Math.max(0, player.spin - dt);
    player.obstacleCooldown = Math.max(0, player.obstacleCooldown - dt);
    updateObstacles(dt);
    let near = nearest(player.pos, player.index), onroad = Math.abs(near.offset) < 8.1, top = (onroad ? 31 : 17) + player.coins * .15 + (player.boost ? 10 : 0);
    player.speed = Math.max(0, Math.min(top, player.speed + (keys.gas ? 17 : -10) * dt - (keys.brake ? 28 * dt : 0) - (player.spin ? 40 * dt : 0)));
    let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let power = Math.min(1, player.speed / 12);
    player.angle -= steer * dt * power * (keys.drift ? 1.45 : 1.05);
    if (keys.drift && steer && player.speed > 12)
        player.charge += dt;
    if (prevDrift && !keys.drift) {
        let stage = player.charge > 2.6 ? 3 : player.charge > 1.5 ? 2 : player.charge > .65 ? 1 : 0;
        if (stage) {
            player.boost = [0, .6, 1.1, 1.7][stage];
            say(['', 'MINI TURBO!', 'SUPER TURBO!', 'ULTRA TURBO!'][stage]);
        }
        player.charge = 0;
    }
    prevDrift = keys.drift;
    player.pos.x += Math.sin(player.angle) * player.speed * dt;
    player.pos.z += Math.cos(player.angle) * player.speed * dt;
    near = nearest(player.pos, player.index);
    player.offroadTime = near.distance > 9 ? player.offroadTime + dt : 0;
    if (player.offroadTime > 2.5) {
        player.pos.copy(point(near.index, 0));
        player.angle = angleFor(near.index);
        player.speed = 8;
        player.offroadTime = 0;
        say('BACK ON TRACK!');
        near = nearest(player.pos, player.index);
    }
    let delta = near.index - player.index;
    if (delta > SAMPLES / 2)
        delta -= SAMPLES;
    if (delta < -SAMPLES / 2)
        delta += SAMPLES;
    player.progress += delta;
    player.index = near.index;
    if (Math.abs(near.offset) > 13) {
        player.pos.copy(point(player.index, Math.sign(near.offset) * 13));
        player.speed *= .82;
    }
    for (let r of rivals) {
        r.obstacleCooldown = Math.max(0, r.obstacleCooldown - dt);
        r.hit = Math.max(0, r.hit - dt);
        let desired = r.hit ? 12 : 24 + Math.sin(r.phase) * 1.2;
        r.speed += (desired - r.speed) * Math.min(1, dt * 1.5);
        r.progress += r.speed * dt / seglen;
        r.lane += (Math.sin(r.progress * .025 + r.phase) * 3 - r.lane) * dt * .7;
        let rp = point(r.progress, r.lane);
        let separation = player.pos.distanceTo(rp);
        if (separation < 2.3 && player.speed > 3) {
            let push = player.pos.clone().sub(rp).setY(0).normalize();
            player.pos.addScaledVector(push, dt * 4);
            player.speed *= Math.pow(.90, dt * 8);
        }
        r.itemTimer -= dt;
        if (r.itemTimer <= 0) {
            r.itemTimer = 9 + r.phase % 3;
            if (Math.abs(r.progress - player.progress) < 25 && r.progress > player.progress && Math.random() < .5) {
                player.spin = 1;
                player.coins = Math.max(0, player.coins - 2);
                say('HIT BY A RIVAL!');
            }
        }
    }
    for (let p of pickups) {
        p.cool = Math.max(0, p.cool - dt);
        p.mesh.visible = !p.cool;
        p.mesh.rotation.y += dt;
        if (!p.cool && p.mesh.position.distanceTo(player.pos) < 2.5) {
            if (p.type === 'coin' && player.coins < 10) {
                player.coins++;
                p.cool = 8;
                say('COIN!');
            }
            else if (p.type === 'box' && player.items.includes(null)) {
                let choices = rank() > 6 ? ['BOOST', 'SEEKER', 'DART'] : ['PEEL', 'DART', 'SEEKER', 'BOOST'];
                let slot = player.items[player.active] === null ? player.active : 1 - player.active;
                player.items[slot] = choices[Math.floor(Math.random() * choices.length)];
                p.cool = 5;
                say('ITEM: ' + player.items[slot]);
            }
        }
    }
    updateProjectiles(dt);
    for (let h of hazards) {
        h.life -= dt;
        if (h.life <= 0)
            continue;
        for (let r of rivals) {
            if (h.mesh.position.distanceTo(r.mesh.position) < 2) {
                r.hit = 1.8;
                h.life = 0;
                say('RIVAL SPUN OUT!');
                break;
            }
        }
        if (h.life < 23 && h.mesh.position.distanceTo(player.pos) < 1.8) {
            player.spin = 1;
            h.life = 0;
            say('SPUN OUT!');
        }
    }
    hazards = hazards.filter(h => { if (h.life <= 0) {
        scene.remove(h.mesh);
        return false;
    } return true; });
    if (player.progress >= SAMPLES * 3) {
        state = 'finished';
        finish();
    }
    updateMeshes();
}
function updateMeshes() { player.mesh.position.copy(player.pos); player.mesh.rotation.y = player.angle - (keys.drift ? ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * .2 : 0); for (let r of rivals) {
    r.mesh.position.copy(point(r.progress, r.lane));
    r.mesh.rotation.y = angleFor(r.progress) + (r.hit ? Math.sin(time * 18) * .6 : 0);
} let back = new THREE.Vector3(Math.sin(player.angle), 0, Math.cos(player.angle)); let desired = player.pos.clone().addScaledVector(back, -11); desired.y = 6.3; camera.position.lerp(desired, .08); let target = player.pos.clone().addScaledVector(back, 8); target.y = 1.2; camera.lookAt(target); }
function finish() { let p = rank(); $('#overlay').hidden = false; $('#overlay .panel').innerHTML = `<p class="eyebrow">RACE COMPLETE</p><h1>${p}<em>${p === 1 ? 'ST' : p === 2 ? 'ND' : p === 3 ? 'RD' : 'TH'}</em><br>PLACE</h1><p>Three laps in ${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')} · ${player.coins} coins</p><button class="primary" id="again">RACE AGAIN →</button><button id="choose">CHOOSE A TRACK</button><p><a href="https://intrepion.github.io/">← Back to Kata Arcade</a></p>`; $('#again').onclick = reset; $('#choose').onclick = showMenu; }
function showMenu() { state = 'title'; $('#overlay .panel').innerHTML = menuMarkup; $('#overlay').hidden = false; $('#hud').hidden = true; $('#touch').hidden = true; $('#track').value = String(selectedTrack); bindStart(); }
// Four original 16-bar arrangements; all pitches are MIDI notes.
const themes = {
    menu: { bpm: 104, wave: 'sine', chords: [[48, 52, 55], [45, 48, 52], [53, 57, 60], [55, 59, 62], [48, 52, 55], [53, 57, 60], [50, 53, 57], [55, 59, 62]], phrases: [[72, 76, 79, null, 76, 74, 72, null], [76, 79, 83, 79, 76, null, 74, 72], [77, 81, 84, null, 81, 79, 76, 74], [79, 83, 86, 84, 81, 79, 76, null]] },
    sunset: { bpm: 142, wave: 'triangle', chords: [[48, 52, 55], [53, 57, 60], [57, 60, 64], [55, 59, 62], [48, 52, 55], [53, 57, 60], [50, 53, 57], [55, 59, 62]], phrases: [[76, 79, 83, 84, 83, 79, 76, null], [72, 76, 79, 81, 79, 76, 74, null], [77, 81, 84, 86, 84, 81, 79, null], [79, 83, 86, 84, 81, 79, 76, 74]] },
    copper: { bpm: 132, wave: 'sawtooth', chords: [[45, 48, 52], [41, 45, 48], [43, 47, 50], [45, 48, 52], [41, 45, 48], [38, 41, 45], [43, 47, 50], [45, 48, 52]], phrases: [[69, 72, 76, null, 79, 76, 72, 69], [65, 69, 72, 76, 74, 72, 69, null], [67, 71, 74, 79, 77, 74, 71, null], [72, 76, 81, 79, 76, 74, 72, 69]] },
    harbor: { bpm: 124, wave: 'sine', chords: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 48, 52], [50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 48, 52]], phrases: [[74, 77, 81, null, 86, 81, 77, null], [70, 74, 77, 82, 81, 77, 74, null], [72, 76, 79, 84, 81, 79, 76, null], [74, 77, 81, 86, 84, 81, 77, 74]] }
};
const phraseOrder = [0, 0, 1, 2, 0, 1, 3, 2, 0, 1, 2, 3, 1, 2, 3, 0];
let musicContext = null, musicGain = null, noiseBuffer = null, musicEnabled = false, musicTrack = '', nextNote = 0, musicStep = 0, musicPlayToken = 0, musicTimer = null;
function desiredMusic() { return ['race', 'countdown', 'paused'].includes(state) ? ['sunset', 'copper', 'harbor'][selectedTrack] : 'menu'; }
function setMusicVolume() { if (!musicGain || !musicContext)
    return; let t = musicContext.currentTime, g = musicEnabled ? Number($('#volume').value) / 100 * .14 : 0; musicGain.gain.cancelScheduledValues(t); musicGain.gain.setTargetAtTime(g, t, .04); }
function synthNote(midi, when, length, wave, level, attack = .015) { if (midi === null)
    return; let osc = musicContext.createOscillator(), env = musicContext.createGain(), end = when + length; osc.type = wave; osc.frequency.setValueAtTime(440 * Math.pow(2, (midi - 69) / 12), when); env.gain.setValueAtTime(.0001, when); env.gain.exponentialRampToValueAtTime(level, when + attack); env.gain.exponentialRampToValueAtTime(.0001, end); osc.connect(env); env.connect(musicGain); osc.start(when); osc.stop(end + .01); }
function drum(when, kind, level) { let env = musicContext.createGain(); env.gain.setValueAtTime(.0001, when); env.gain.exponentialRampToValueAtTime(level, when + .004); env.gain.exponentialRampToValueAtTime(.0001, when + (kind === 'kick' ? .16 : kind === 'snare' ? .11 : .035)); env.connect(musicGain); if (kind === 'kick') {
    let osc = musicContext.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, when);
    osc.frequency.exponentialRampToValueAtTime(46, when + .12);
    osc.connect(env);
    osc.start(when);
    osc.stop(when + .18);
}
else {
    let source = musicContext.createBufferSource(), filter = musicContext.createBiquadFilter();
    source.buffer = noiseBuffer;
    filter.type = 'highpass';
    filter.frequency.value = kind === 'snare' ? 1300 : 6500;
    source.connect(filter);
    filter.connect(env);
    source.start(when);
    source.stop(when + (kind === 'snare' ? .12 : .04));
} }
function musicTick() { if (!musicContext || !musicEnabled || musicContext.state === 'closed' || musicContext.state === 'suspended')
    return; let now = musicContext.currentTime, desired = desiredMusic(); if (desired !== musicTrack) {
    musicTrack = desired;
    musicStep = 0;
    nextNote = now + .18;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setTargetAtTime(.0001, now, .04);
    musicGain.gain.setTargetAtTime(Number($('#volume').value) / 100 * .14, now + .14, .07);
} if (nextNote < now - .3)
    nextNote = now; let theme = themes[musicTrack], stepSeconds = 60 / theme.bpm / 2; while (nextNote < now + .25) {
    let step = musicStep % 128, bar = Math.floor(step / 8), beat = step % 8, chord = theme.chords[bar % 8], phrase = theme.phrases[phraseOrder[bar]], dynamic = bar < 4 ? .72 : bar < 8 ? .9 : bar < 12 ? 1 : .86;
    let note = phrase[beat];
    if ((bar === 7 || bar === 15) && beat === 7)
        note = chord[0] + 24;
    synthNote(note, nextNote, stepSeconds * .85, theme.wave, .19 * dynamic);
    if (note !== null && bar >= 8 && beat % 2 === 0)
        synthNote(note - 12, nextNote, stepSeconds * .8, 'sine', .06);
    if (beat === 0) {
        for (let n of chord)
            synthNote(n + 12, nextNote, stepSeconds * 6, 'sine', .045 * dynamic, .12);
    }
    if (beat % 2 === 0)
        synthNote(chord[0] + (beat === 4 ? 7 : 0), nextNote, stepSeconds * 1.5, 'triangle', .15 * dynamic);
    if (beat === 0 || beat === 4)
        drum(nextNote, 'kick', .19 * dynamic);
    if (beat === 2 || beat === 6)
        drum(nextNote, 'snare', .09 * dynamic);
    if (beat % 2 === 1 && bar >= 4)
        drum(nextNote, 'hat', .035 * dynamic);
    musicStep++;
    nextNote += stepSeconds;
} }
function toggleMusic() { if (!musicContext) {
    try {
        musicContext = new (window.AudioContext || window.webkitAudioContext)();
        musicGain = musicContext.createGain();
        musicGain.gain.value = 0;
        musicGain.connect(musicContext.destination);
        noiseBuffer = musicContext.createBuffer(1, Math.ceil(musicContext.sampleRate * .15), musicContext.sampleRate);
        let samples = noiseBuffer.getChannelData(0), seed = 19;
        for (let i = 0; i < samples.length; i++) {
            seed = (seed * 16807) % 2147483647;
            samples[i] = seed / 1073741823.5 - 1;
        }
    }
    catch {
        $('#sound').textContent = '♫ Music unavailable';
        return;
    }
} musicEnabled = !musicEnabled; $('#sound').textContent = musicEnabled ? '♫ Music on' : '♫ Music off'; $('#sound').setAttribute('aria-pressed', String(musicEnabled)); if (musicEnabled) {
    musicTrack = '';
    nextNote = musicContext.currentTime;
    let token = ++musicPlayToken, attempt = musicContext.resume();
    if (attempt && attempt.catch)
        attempt.catch(() => { if (token !== musicPlayToken || !musicEnabled)
            return; musicEnabled = false; setMusicVolume(); if (musicTimer) {
            clearInterval(musicTimer);
            musicTimer = null;
        } $('#sound').textContent = '♫ Music unavailable'; $('#sound').setAttribute('aria-pressed', 'false'); });
    musicTick();
    if (!musicTimer)
        musicTimer = setInterval(musicTick, 60);
}
else {
    musicPlayToken++;
    setMusicVolume();
    if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = null;
    }
} }
function resize() { let r = canvas.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resize);
resize();
buildCourse();
camera.position.set(0, 35, 60);
camera.lookAt(0, 0, 0);
function frame(t) { let dt = Math.min(.04, (t - last) / 1000 || 0); last = t; update(dt); if (player) {
    $('#place').innerHTML = rank() + '<sup>' + (rank() === 1 ? 'st' : rank() === 2 ? 'nd' : rank() === 3 ? 'rd' : 'th') + '</sup>';
    $('#lap').textContent = Math.min(3, Math.max(1, Math.floor(player.progress / SAMPLES) + 1)) + ' / 3';
    $('#coins').textContent = '● ' + player.coins + ' / 10';
    $('#item').textContent = itemName();
    $('#reserve').textContent = player.items[1 - player.active] || '—';
    $('#slot-label').textContent = 'ACTIVE ' + (player.active + 1) + ' / 2';
    $('#speed').innerHTML = Math.round(player.speed * 5) + ' <small>KM/H</small>';
    $('#message').textContent = state === 'countdown' ? Math.ceil(countdown) : state === 'paused' ? 'PAUSED' : noticeTime > 0 ? notice : player.charge > .65 ? (['BLUE SPARKS', 'ORANGE SPARKS', 'PINK SPARKS'][player.charge > 2.6 ? 2 : player.charge > 1.5 ? 1 : 0]) : '';
} renderer.render(scene, camera); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
const mapping = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'gas', w: 'gas', ArrowDown: 'brake', s: 'brake', ' ': 'drift', Shift: 'drift' };
function pause() { if (state === 'race')
    state = 'paused';
else if (state === 'paused')
    state = 'race'; }
window.addEventListener('keydown', e => { let k = mapping[e.key]; if (k) {
    keys[k] = true;
    e.preventDefault();
} if (e.key.toLowerCase() === 'x' && !e.repeat)
    useItem(); if (e.key.toLowerCase() === 'c' && !e.repeat)
    switchItem(); if (e.key.toLowerCase() === 'p' && !e.repeat)
    pause(); if (e.key.toLowerCase() === 'r' && !e.repeat)
    recover(); });
window.addEventListener('keyup', e => { let k = mapping[e.key]; if (k) {
    keys[k] = false;
    e.preventDefault();
} });
window.addEventListener('blur', () => { Object.keys(keys).forEach(k => keys[k] = false); if (state === 'race')
    state = 'paused'; });
document.querySelectorAll('[data-key]').forEach(b => { let k = b.dataset.key; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (k === 'item')
    useItem();
else if (k === 'switch')
    switchItem();
else
    keys[k] = true; }); for (let ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    b.addEventListener(ev, () => { if (k !== 'item' && k !== 'switch')
        keys[k] = false; }); });
function bindStart() { $('#start').onclick = () => { selectedTrack = Number($('#track').value) || 0; reset(); }; }
bindStart();
$('#pause').onclick = pause;
$('#recover').onclick = recover;
$('#sound').onclick = toggleMusic;
$('#volume').oninput = setMusicVolume;
