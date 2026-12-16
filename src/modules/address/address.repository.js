import { eq, and, isNull, isNotNull, inArray, count } from "drizzle-orm";

import { db } from "../../database/db.js";
import { addressPool } from "../../database/schema/addressPool.js";
import { users } from "../../database/schema/users.js";

export class AddressRepository {
  // Find an active address already assigned to a user.
  static async findUserAddress(userId, network) {
    const [address] = await db
      .select()
      .from(addressPool)
      .where(
        and(
          eq(addressPool.assignedUserId, userId),
          eq(addressPool.network, network),
          eq(addressPool.status, "active"),
        ),
      )
      .limit(1);

    return address ?? null;
  }

  // Find an available address.
  static async findAvailableAddress(network) {
    const [address] = await db
      .select()
      .from(addressPool)
      .where(
        and(
          eq(addressPool.network, network),
          eq(addressPool.status, "active"),
          isNull(addressPool.assignedUserId),
        ),
      )
      .limit(1);

    return address ?? null;
  }

  // Assign an address only if it is still available.
  static async assignAddress(addressId, userId) {
    const [address] = await db
      .update(addressPool)
      .set({
        assignedUserId: userId,
        assignedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(addressPool.id, addressId),
          eq(addressPool.status, "active"),
          isNull(addressPool.assignedUserId),
        ),
      )
      .returning();

    return address ?? null;
  }

  // Find or atomically assign an address to a user.
  static async assignAvailableAddress(userId, network) {
    return db.transaction(async (tx) => {
      // Lock the user row to prevent simultaneous assignments
      // for the same user and network.
      const [user] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, userId))
        .for("update");

      if (!user) {
        return null;
      }

      // Check whether the user already has an address.
      const [existing] = await tx
        .select()
        .from(addressPool)
        .where(
          and(
            eq(addressPool.assignedUserId, userId),
            eq(addressPool.network, network),
            eq(addressPool.status, "active"),
          ),
        )
        .limit(1);

      if (existing) {
        return existing;
      }

      // Lock an unused address so another transaction
      // cannot select the same address.
      const [available] = await tx
        .select()
        .from(addressPool)
        .where(
          and(
            eq(addressPool.network, network),
            eq(addressPool.status, "active"),
            isNull(addressPool.assignedUserId),
          ),
        )
        .limit(1)
        .for("update", { skipLocked: true });

      if (!available) {
        return null;
      }

      const [assigned] = await tx
        .update(addressPool)
        .set({
          assignedUserId: userId,
          assignedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(addressPool.id, available.id),
            isNull(addressPool.assignedUserId),
            eq(addressPool.status, "active"),
          ),
        )
        .returning();

      return assigned ?? null;
    });
  }

  // Find an address using its exact wallet address.
  static async findByWalletAddress(address) {
    const [record] = await db
      .select()
      .from(addressPool)
      .where(eq(addressPool.address, address))
      .limit(1);

    return record ?? null;
  }

  // Import multiple addresses.
  static async createMany(values) {
    if (!values.length) {
      return [];
    }

    return db
      .insert(addressPool)
      .values(values)
      .onConflictDoNothing({
        target: addressPool.address,
      })
      .returning();
  }

  // Find multiple addresses.
  static async findManyByAddress(addresses) {
    if (!addresses.length) {
      return [];
    }

    return db
      .select()
      .from(addressPool)
      .where(inArray(addressPool.address, addresses));
  }

  // Paginated address listing.
  static async findByNetworkPag(network, page = 1, limit = 10) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.max(1, Number(limit) || 10);

    return db
      .select()
      .from(addressPool)
      .where(eq(addressPool.network, network))
      .orderBy(addressPool.createdAt)
      .limit(safeLimit)
      .offset((safePage - 1) * safeLimit);
  }

  // Count addresses belonging to a network.
  static async countByNetwork(network) {
    const [{ total }] = await db
      .select({ total: count() })
      .from(addressPool)
      .where(eq(addressPool.network, network));

    return Number(total);
  }

  // Address inventory statistics.
  static async statistics(network) {
    const conditions = eq(addressPool.network, network);

    const [{ total }] = await db
      .select({ total: count() })
      .from(addressPool)
      .where(conditions);

    const [{ assigned }] = await db
      .select({ assigned: count() })
      .from(addressPool)
      .where(and(conditions, isNotNull(addressPool.assignedUserId)));

    const [{ inactive }] = await db
      .select({ inactive: count() })
      .from(addressPool)
      .where(and(conditions, eq(addressPool.status, "inactive")));

    const [{ available }] = await db
      .select({ available: count() })
      .from(addressPool)
      .where(
        and(
          conditions,
          eq(addressPool.status, "active"),
          isNull(addressPool.assignedUserId),
        ),
      );

    return {
      total: Number(total),
      assigned: Number(assigned),
      inactive: Number(inactive),
      available: Number(available),
    };
  }
}
