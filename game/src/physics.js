export const BODY_KIND = { CIRCLE: 'circle', BOX: 'box' };

function createBody(kind, opts) {
    const { static: isStatic = false, x = 0, y = 0, vx = 0, vy = 0, angle = 0, angVel = 0,
        w = 1, h = 1, r = 1, density = 1, restitution = 0.4, friction = 0.6,
        part = 0, age = 0, fuse = -1, popTimer = -1, lift = false } = opts;
    let mass, invMass, invI;
    if (isStatic) {
        mass = Infinity;
        invMass = 0;
        invI = 0;
    } else {
        if (kind === BODY_KIND.CIRCLE) {
            const area = Math.PI * r * r;
            mass = area * density;
            invMass = 1 / mass;
            invI = 1 / (0.5 * mass * r * r);
        } else {
            const area = w * h;
            mass = area * density;
            invMass = 1 / mass;
            invI = 1 / ((1/12) * mass * (w * w + h * h));
        }
    }
    return {
        kind,
        x, y,
        vx, vy,
        angle, angVel,
        w, h, r,
        mass, invMass, invI,
        restitution, friction,
        static: isStatic,
        dead: false,
        part,
        age,
        sleeping: false,
        sleepTime: 0,
        fuse,
        popTimer,
        lift
    };
}
export { createBody };

export function createPhysicsWorld(rng) {
    return {
        bodies: [],
        pins: [],
        springs: [],
        gravityDir: 1,
        wind: 0,
        rng
    };
}

export function addPin(world, a, b, rest) {
    world.pins.push({ a, b, rest });
}

function dot(ax, ay, bx, by) { return ax * bx + ay * by; }
function cross(ax, ay, bx, by) { return ax * by - ay * bx; }
function length(ax, ay) { return Math.hypot(ax, ay); }
function normalize(ax, ay) { const len = length(ax, ay); return len > 0 ? { x: ax/len, y: ay/len } : { x: 0, y: 0 }; }
function addVec(out, ax, ay, bx, by) { out.x = ax + bx; out.y = ay + by; }
function subVec(out, ax, ay, bx, by) { out.x = ax - bx; out.y = ay - by; }
function mulVec(out, ax, ay, s) { out.x = ax * s; out.y = ay * s; }

function getBoxVertices(body) {
    const hw = body.w * 0.5;
    const hh = body.h * 0.5;
    const cos = Math.cos(body.angle);
    const sin = Math.sin(body.angle);
    return [
        { x: body.x + cos * -hw - sin * -hh, y: body.y + sin * -hw + cos * -hh },
        { x: body.x + cos *  hw - sin * -hh, y: body.y + sin *  hw + cos * -hh },
        { x: body.x + cos *  hw - sin *  hh, y: body.y + sin *  hw + cos *  hh },
        { x: body.x + cos * -hw - sin *  hh, y: body.y + sin * -hw + cos *  hh }
    ];
}

function projectPolygon(vertices, axis) {
    let min = dot(vertices[0].x, vertices[0].y, axis.x, axis.y);
    let max = min;
    for (let i = 1; i < vertices.length; i++) {
        const p = dot(vertices[i].x, vertices[i].y, axis.x, axis.y);
        if (p < min) min = p;
        if (p > max) max = p;
    }
    return { min, max };
}

function circleCircleContact(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = length(dx, dy);
    const rSum = a.r + b.r;
    if (dist >= rSum) return null;
    let nx, ny, pen;
    if (dist > 0) {
        nx = dx / dist;
        ny = dy / dist;
        pen = rSum - dist;
    } else {
        nx = 1; ny = 0; pen = rSum;
    }
    return {
        a, b,
        normal: { x: nx, y: ny },
        penetration: pen,
        contactA: { x: a.x + nx * a.r, y: a.y + ny * a.r },
        contactB: { x: b.x - nx * b.r, y: b.y - ny * b.r }
    };
}

function circleBoxContact(circle, box) {
    const cos = Math.cos(box.angle);
    const sin = Math.sin(box.angle);
    const dx = circle.x - box.x;
    const dy = circle.y - box.y;
    const localX = cos * dx + sin * dy;
    const localY = -sin * dx + cos * dy;
    const hw = box.w * 0.5;
    const hh = box.h * 0.5;
    let closestX = localX;
    let closestY = localY;
    if (closestX < -hw) closestX = -hw;
    else if (closestX > hw) closestX = hw;
    if (closestY < -hh) closestY = -hh;
    else if (closestY > hh) closestY = hh;
    const distX = localX - closestX;
    const distY = localY - closestY;
    const distSq = distX * distX + distY * distY;
    const r = circle.r;
    if (distSq >= r * r) return null;
    const dist = Math.sqrt(distSq);
    let nx, ny, pen;
    if (dist > 0) {
        const worldNx = cos * distX - sin * distY;
        const worldNy = sin * distX + cos * distY;
        const len = length(worldNx, worldNy);
        nx = worldNx / len;
        ny = worldNy / len;
        pen = r - dist;
    } else {
        // circle center inside box, push out along shortest axis
        const penetrationX = hw - Math.abs(localX);
        const penetrationY = hh - Math.abs(localY);
        if (penetrationX < penetrationY) {
            nx = localX >= 0 ? cos : -cos;
            ny = localX >= 0 ? sin : -sin;
            pen = penetrationX;
        } else {
            nx = localY >= 0 ? -sin : sin;
            ny = localY >= 0 ? cos : -cos;
            pen = penetrationY;
        }
    }
    const contactAx = circle.x + nx * circle.r;
    const contactAy = circle.y + ny * circle.r;
    const contactBx = box.x + cos * closestX - sin * closestY;
    const contactBy = box.y + sin * closestX + cos * closestY;
    return {
        a: circle, b: box,
        normal: { x: nx, y: ny },
        penetration: pen,
        contactA: { x: contactAx, y: contactAy },
        contactB: { x: contactBx, y: contactBy }
    };
}

function boxBoxContact(a, b) {
    const vertsA = getBoxVertices(a);
    const vertsB = getBoxVertices(b);
    const axes = [];
    // normals from A
    axes.push({ x: Math.cos(a.angle), y: Math.sin(a.angle) });
    axes.push({ x: -Math.sin(a.angle), y: Math.cos(a.angle) });
    // normals from B
    axes.push({ x: Math.cos(b.angle), y: Math.sin(b.angle) });
    axes.push({ x: -Math.sin(b.angle), y: Math.cos(b.angle) });
    let bestAxis = null;
    let bestOverlap = Infinity;
    for (const axis of axes) {
        const projA = projectPolygon(vertsA, axis);
        const projB = projectPolygon(vertsB, axis);
        const overlap = Math.min(projA.max, projB.max) - Math.max(projA.min, projB.min);
        if (overlap <= 0) return null; // separating axis found
        if (overlap < bestOverlap) {
            bestOverlap = overlap;
            bestAxis = axis;
        }
    }
    if (!bestAxis) return null;
    // ensure normal points from A to B
    const centerDx = b.x - a.x;
    const centerDy = b.y - a.y;
    if (dot(centerDx, centerDy, bestAxis.x, bestAxis.y) < 0) {
        bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
    }
    // find contact point: vertex of B most penetrating into A
    let minProj = Infinity;
    let contactB = null;
    for (const v of vertsB) {
        const proj = dot(v.x, v.y, bestAxis.x, bestAxis.y);
        if (proj < minProj) {
            minProj = proj;
            contactB = v;
        }
    }
    // contact point on A is projection of contactB onto A's reference face
    // For simplicity, use contactB as contact point for both (slight penetration)
    const contactA = { x: contactB.x - bestAxis.x * bestOverlap, y: contactB.y - bestAxis.y * bestOverlap };
    return {
        a, b,
        normal: { x: bestAxis.x, y: bestAxis.y },
        penetration: bestOverlap,
        contactA,
        contactB
    };
}

function generateContacts(world) {
    const contacts = [];
    const bodies = world.bodies;
    for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        if (a.dead || a.sleeping) continue;
        for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j];
            if (b.dead || b.sleeping) continue;
            if (a.static && b.static) continue;
            let contact = null;
            if (a.kind === BODY_KIND.CIRCLE && b.kind === BODY_KIND.CIRCLE) {
                contact = circleCircleContact(a, b);
            } else if (a.kind === BODY_KIND.CIRCLE && b.kind === BODY_KIND.BOX) {
                contact = circleBoxContact(a, b);
            } else if (a.kind === BODY_KIND.BOX && b.kind === BODY_KIND.CIRCLE) {
                contact = circleBoxContact(b, a);
                if (contact) {
                    contact.normal.x = -contact.normal.x;
                    contact.normal.y = -contact.normal.y;
                    const temp = contact.contactA;
                    contact.contactA = contact.contactB;
                    contact.contactB = temp;
                }
            } else {
                contact = boxBoxContact(a, b);
            }
            if (contact) contacts.push(contact);
        }
    }
    return contacts;
}

function resolveContact(contact, dt) {
    const { a, b, normal, penetration, contactA, contactB } = contact;
    const nx = normal.x;
    const ny = normal.y;
    // relative velocity at contact point
    const rax = contactA.x - a.x;
    const ray = contactA.y - a.y;
    const rbx = contactB.x - b.x;
    const rby = contactB.y - b.y;
    const vax = a.vx - a.angVel * ray;
    const vay = a.vy + a.angVel * rax;
    const vbx = b.vx - b.angVel * rby;
    const vby = b.vy + b.angVel * rbx;
    const dvx = vbx - vax;
    const dvy = vby - vay;
    const vn = dot(dvx, dvy, nx, ny);
    if (vn > 0) return; // separating
    // restitution
    const e = Math.min(a.restitution, b.restitution);
    // impulse magnitude
    const raxn = cross(rax, ray, nx, ny);
    const rbxn = cross(rbx, rby, nx, ny);
    const invMassSum = a.invMass + b.invMass + a.invI * raxn * raxn + b.invI * rbxn * rbxn;
    if (invMassSum <= 0) return;
    let j = -(1 + e) * vn / invMassSum;
    // friction
    const tx = -ny;
    const ty = nx;
    const vt = dot(dvx, dvy, tx, ty);
    const raxt = cross(rax, ray, tx, ty);
    const rbxt = cross(rbx, rby, tx, ty);
    const invMassSumT = a.invMass + b.invMass + a.invI * raxt * raxt + b.invI * rbxt * rbxt;
    let jt = -vt / invMassSumT;
    const maxFriction = j * Math.min(a.friction, b.friction);
    if (jt > maxFriction) jt = maxFriction;
    else if (jt < -maxFriction) jt = -maxFriction;
    // apply impulse
    const ix = nx * j + tx * jt;
    const iy = ny * j + ty * jt;
    a.vx -= ix * a.invMass;
    a.vy -= iy * a.invMass;
    a.angVel -= (rax * iy - ray * ix) * a.invI;
    b.vx += ix * b.invMass;
    b.vy += iy * b.invMass;
    b.angVel += (rbx * iy - rby * ix) * b.invI;
    // thud event
    if (Math.abs(vn) > 100 && !a.static && !b.static) {
        // event will be pushed in stepPhysics
        contact.thud = true;
        contact.thudMass = a.mass + b.mass;
        contact.thudX = contactA.x;
        contact.thudY = contactA.y;
    }
}

function positionalCorrection(contact) {
    const { a, b, normal, penetration } = contact;
    const percent = 0.8;
    const slop = 0.5;
    const correction = Math.max(penetration - slop, 0) * percent / (a.invMass + b.invMass);
    if (correction <= 0) return;
    const nx = normal.x;
    const ny = normal.y;
    a.x -= nx * correction * a.invMass;
    a.y -= ny * correction * a.invMass;
    b.x += nx * correction * b.invMass;
    b.y += ny * correction * b.invMass;
}

function solvePins(world) {
    for (const pin of world.pins) {
        const { a, b, rest } = pin;
        if (a.dead || b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = length(dx, dy);
        if (dist === 0) continue;
        const diff = (dist - rest) / dist;
        const nx = dx * diff;
        const ny = dy * diff;
        const invMassSum = a.invMass + b.invMass;
        if (invMassSum === 0) continue;
        a.x += nx * a.invMass / invMassSum;
        a.y += ny * a.invMass / invMassSum;
        b.x -= nx * b.invMass / invMassSum;
        b.y -= ny * b.invMass / invMassSum;
    }
}

function applySprings(world, dt) {
    for (const spring of world.springs) {
        const { a, b, rest, k = 220, damp = 8 } = spring;
        if (a.dead || b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = length(dx, dy);
        if (dist === 0) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        const dvx = b.vx - a.vx;
        const dvy = b.vy - a.vy;
        const vRel = dot(dvx, dvy, nx, ny);
        const force = -k * (dist - rest) - damp * vRel;
        const fx = nx * force;
        const fy = ny * force;
        a.vx -= fx * a.invMass * dt;
        a.vy -= fy * a.invMass * dt;
        b.vx += fx * b.invMass * dt;
        b.vy += fy * b.invMass * dt;
    }
}

export function stepPhysics(world, dt, events) {
    // gravity and wind
    for (const body of world.bodies) {
        if (body.dead || body.static || body.sleeping) continue;
        body.vy += 900 * world.gravityDir * dt;
        body.vx += world.wind * dt;
    }
    // integrate positions
    for (const body of world.bodies) {
        if (body.dead || body.static || body.sleeping) continue;
        body.x += body.vx * dt;
        body.y += body.vy * dt;
        body.angle += body.angVel * dt;
    }
    // detect contacts
    const contacts = generateContacts(world);
    // 3 solver iterations
    for (let iter = 0; iter < 3; iter++) {
        for (const contact of contacts) {
            resolveContact(contact, dt);
        }
        // positional correction after each iteration
        for (const contact of contacts) {
            positionalCorrection(contact);
        }
    }
    // push thud events
    for (const contact of contacts) {
        if (contact.thud) {
            events.push({ type: 'thud', mass: contact.thudMass, x: contact.thudX, y: contact.thudY });
        }
    }
    // pin constraints (2 iterations)
    for (let iter = 0; iter < 2; iter++) {
        solvePins(world);
    }
    // spring forces
    applySprings(world, dt);
    // lift (balloon buoyancy)
    for (const body of world.bodies) {
        if (body.dead || body.static) continue;
        if (body.lift) {
            body.vy -= 520 * dt;
        }
    }
    // fuse and popTimer
    for (const body of world.bodies) {
        if (body.dead) continue;
        if (body.fuse > 0) {
            body.fuse -= dt;
            if (body.fuse <= 0) {
                explodeAt(world, body.x, body.y, 180, 900);
                events.push({ type: 'boom', x: body.x, y: body.y });
                body.dead = true;
            }
        }
        if (body.popTimer > 0) {
            body.popTimer -= dt;
            if (body.popTimer <= 0) {
                body.dead = true;
                events.push({ type: 'pop', x: body.x, y: body.y });
            }
        }
    }
    // sleep
    for (const body of world.bodies) {
        if (body.dead || body.static) continue;
        const speed = length(body.vx, body.vy);
        if (speed < 8 && Math.abs(body.angVel) < 0.4) {
            body.sleepTime += dt;
            if (body.sleepTime > 0.5) {
                body.sleeping = true;
                body.vx = 0;
                body.vy = 0;
                body.angVel = 0;
            }
        } else {
            body.sleepTime = 0;
            body.sleeping = false;
        }
    }
    // floor and walls
    const floorY = 660;
    const leftWall = 20;
    const rightWall = 1260;
    for (const body of world.bodies) {
        if (body.dead || body.static) continue; // statics never move
        // Use the body's real extents: a wide box is not a circle.
        let bottom, left, right;
        if (body.kind === BODY_KIND.CIRCLE) {
            bottom = body.y + body.r;
            left = body.x - body.r;
            right = body.x + body.r;
        } else {
            const verts = getBoxVertices(body);
            bottom = verts[0].y; left = verts[0].x; right = verts[0].x;
            for (const v of verts) {
                if (v.y > bottom) bottom = v.y;
                if (v.x < left) left = v.x;
                if (v.x > right) right = v.x;
            }
        }
        // floor
        if (bottom > floorY) {
            body.y -= bottom - floorY;
            if (body.vy > 0) body.vy = -body.vy * body.restitution;
            if (Math.abs(body.vy) < 10) body.vy = 0;
        }
        // walls
        if (left < leftWall) {
            body.x += leftWall - left;
            if (body.vx < 0) body.vx = -body.vx * body.restitution;
        }
        if (right > rightWall) {
            body.x -= right - rightWall;
            if (body.vx > 0) body.vx = -body.vx * body.restitution;
        }
        // death below
        if (body.y > 820) {
            body.dead = true;
        }
    }
    // remove dead bodies from world? Not required, but we can keep them and skip.
}

export function explodeAt(world, x, y, radius, power) {
    for (const body of world.bodies) {
        if (body.dead || body.static) continue;
        const dx = body.x - x;
        const dy = body.y - y;
        const dist = length(dx, dy);
        if (dist < radius && dist > 0) {
            const factor = (1 - dist / radius);
            const nx = dx / dist;
            const ny = dy / dist;
            const impulse = power * factor;
            body.vx += nx * impulse * body.invMass;
            body.vy += ny * impulse * body.invMass;
        }
    }
}
