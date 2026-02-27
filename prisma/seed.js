const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const existingOwner = await prisma.user.findFirst({
    where: { role: "owner", status: "active" },
  });
  if (!existingOwner) {
    const passwordHash = await bcrypt.hash("ChangeMe123!", 12);
    const owner = await prisma.user.create({
      data: {
        email: "owner@krmrice.com",
        passwordHash,
        fullName: "Owner",
        role: "owner",
        status: "active",
      },
    });
    console.log(
      "Created owner:",
      owner.email,
      "- password: ChangeMe123! (change after first login)"
    );
  } else {
    console.log("Owner already exists");
  }

  const branchCount = await prisma.branch.count();
  if (branchCount === 0) {
    await prisma.branch.createMany({
      data: [
        { name: "Branch 1", address: "Address 1", contact: "Contact 1" },
        { name: "Branch 2", address: "Address 2", contact: "Contact 2" },
        { name: "Branch 3", address: "Address 3", contact: "Contact 3" },
      ],
    });
    console.log("Created 3 branches");
  }

  const inventoryCount = await prisma.inventory.count();
  if (inventoryCount === 0) {
    const branches = await prisma.branch.findMany();
    for (const branch of branches) {
      await prisma.inventory.create({
        data: {
          branchId: branch.id,
          itemName: "Premium Rice",
          unit: "sack",
          price: 1200,
          quantity: 50,
          lowStockThreshold: 10,
        },
      });
    }
    console.log("Created initial inventory for all branches");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
