// prisma/seed.ts
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  addDays,
  isWeekend,
  setHours,
  setMinutes,
  setSeconds,
  startOfDay,
} from "date-fns";

const prisma = new PrismaClient();
const at = (d: Date, h: number, m = 0) =>
  setSeconds(setMinutes(setHours(d, h), m), 0);

type Created = {
  sessions: number;
  slots: number;
  reservations: number;
  users: number;
};

async function main() {
  // 0) Clean DB in FK-safe order (adjust names if your schema differs)
  await prisma.reservation.deleteMany();
  await prisma.notification.deleteMany().catch(() => {});
  await prisma.session.deleteMany();
  await prisma.equipmentSlot.deleteMany();
  await prisma.class.deleteMany();
  await prisma.equipment.deleteMany();
  await prisma.user.deleteMany();

  // 1) Users
  const passwordHash = await bcrypt.hash("password", 10);

  const admins = [{ email: "admin@gym.test", name: "Admin", role: Role.ADMIN }];
  const coaches = [
    { email: "alex.coach@gym.test", name: "Alex Coach", role: Role.COACH },
    { email: "sam.coach@gym.test", name: "Sam Coach", role: Role.COACH },
    { email: "lee.coach@gym.test", name: "Lee Coach", role: Role.COACH },
  ];
  const members = Array.from({ length: 15 }).map((_, i) => ({
    email: `member${i + 1}@gym.test`,
    name: `Member ${i + 1}`,
    role: Role.MEMBER,
  }));

  const users = await prisma.$transaction([
    ...admins.map((u) =>
      prisma.user.create({ data: { ...u, password: passwordHash } })
    ),
    ...coaches.map((u) =>
      prisma.user.create({ data: { ...u, password: passwordHash } })
    ),
    ...members.map((u) =>
      prisma.user.create({ data: { ...u, password: passwordHash } })
    ),
  ]);

  const coachIds = users.filter((u) => u.role === "COACH").map((u) => u.id);
  const memberIds = users.filter((u) => u.role === "MEMBER").map((u) => u.id);
  const admin = users.find((u) => u.role === "ADMIN")!;

  // 2) Catalog (equipments & classes)
  const equipments = await prisma.$transaction([
    prisma.equipment.create({
      data: { name: "Treadmill", description: "Cardio machine", capacity: 3 },
    }),
    prisma.equipment.create({
      data: { name: "Bike", description: "Stationary bike", capacity: 4 },
    }),
    prisma.equipment.create({
      data: { name: "Rowing", description: "Rowing machine", capacity: 2 },
    }),
    prisma.equipment.create({
      data: {
        name: "Bench Press",
        description: "Strength station",
        capacity: 2,
      },
    }),
  ]);

  const classes = await prisma.$transaction([
    prisma.class.create({
      data: {
        title: "Strength Basics",
        description: "Full body intro",
        capacity: 10,
      },
    }),
    prisma.class.create({
      data: {
        title: "HIIT 45",
        description: "High intensity intervals",
        capacity: 12,
      },
    }),
    prisma.class.create({
      data: {
        title: "Yoga Flow",
        description: "Mobility & breathing",
        capacity: 14,
      },
    }),
  ]);

  // 3) Schedule for the next 14 days
  const created: Created = {
    sessions: 0,
    slots: 0,
    reservations: 0,
    users: users.length,
  };

  // Helper to mark container status by occupancy
  async function setStatusIfFull(
    kind: "session" | "slot",
    id: number,
    capacity: number,
    count: number
  ) {
    if (count >= capacity) {
      if (kind === "session") {
        await prisma.session.update({
          where: { id },
          data: { status: "full" as any },
        });
      } else {
        await prisma.equipmentSlot.update({
          where: { id },
          data: { status: "full" as any },
        });
      }
    }
  }

  for (let i = 0; i < 14; i++) {
    const day = addDays(startOfDay(new Date()), i);
    const isWE = isWeekend(day);

    // Sessions (weekday evenings, weekend mornings)
    // pick a coach round-robin
    let coachIdx = 0;

    for (const c of classes) {
      const times = isWE
        ? [
            { s: at(day, 10, 0), e: at(day, 11, 0) },
            { s: at(day, 11, 30), e: at(day, 12, 15) },
          ]
        : [
            { s: at(day, 18, 0), e: at(day, 19, 0) },
            { s: at(day, 19, 30), e: at(day, 20, 15) },
          ];

      for (const t of times) {
        const coachId = coachIds[coachIdx % coachIds.length];
        coachIdx++;

        const session = await prisma.session.create({
          data: {
            classId: c.id,
            coachId,
            start: t.s,
            end: t.e,
            capacity: c.capacity,
            status: "open" as any,
          } as any,
        });
        created.sessions++;

        // Pre-book ~60% capacity. Make ~25% chance to fully book.
        const cap = c.capacity;
        const targetCount =
          Math.random() < 0.25
            ? cap
            : Math.max(
                0,
                Math.floor(cap * 0.6) - Math.floor(Math.random() * 3)
              );

        const bookFor = shuffle(memberIds).slice(0, targetCount);
        let count = 0;
        for (const uid of bookFor) {
          await prisma.reservation
            .create({
              data: {
                userId: uid,
                targetType: "SESSION" as any,
                targetId: session.id,
                status: "reserved" as any,
                sessionId: session.id,
              },
            })
            .then(() => count++)
            .catch(() => {}); // ignore duplicates if any
        }

        await setStatusIfFull("session", session.id, cap, count);
      }
    }

    // Equipment slots (3 per day per equipment)
    for (const eq of equipments) {
      const slotTimes = [
        { s: at(day, 8, 0), e: at(day, 8, 45) },
        { s: at(day, 12, 0), e: at(day, 12, 45) },
        { s: at(day, 17, 0), e: at(day, 17, 45) },
      ];

      for (const t of slotTimes) {
        const slot = await prisma.equipmentSlot.create({
          data: {
            equipmentId: eq.id,
            start: t.s,
            end: t.e,
            capacity: eq.capacity,
            status: "open" as any,
          } as any,
        });
        created.slots++;

        // Pre-book ~50% capacity for equipment, sometimes full
        const cap = eq.capacity;
        const targetCount =
          Math.random() < 0.2
            ? cap
            : Math.max(
                0,
                Math.floor(cap * 0.5) - Math.floor(Math.random() * 2)
              );

        const bookFor = shuffle(memberIds).slice(0, targetCount);
        let count = 0;
        for (const uid of bookFor) {
          await prisma.reservation
            .create({
              data: {
                userId: uid,
                targetType: "EQUIPMENT" as any,
                targetId: slot.id,
                status: "reserved" as any,
                equipmentSlotId: slot.id,
              },
            })
            .then(() => count++)
            .catch(() => {});
        }

        await setStatusIfFull("slot", slot.id, cap, count);
      }
    }
  }

  // 4) A couple of notifications for admin demo
  await prisma.notification.createMany({
    data: [
      { userId: admin.id, message: "Welcome to Gym Reservations 👋" },
      { userId: admin.id, message: "Sample data generated successfully." },
    ],
  });

  // Stats out
  const sessionCount = await prisma.session.count();
  const slotCount = await prisma.equipmentSlot.count();
  const resCount = await prisma.reservation.count();

  console.log("— SEED SUMMARY —");
  console.log(
    `Users: ${created.users} (Coaches: ${coachIds.length}, Members: ${memberIds.length}, Admins: 1)`
  );
  console.log(`Sessions: ${sessionCount}, Equipment slots: ${slotCount}`);
  console.log(`Pre-created reservations: ${resCount}`);
  console.log('Passwords for all test users: "password"');
}

// Fisher–Yates shuffle
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
