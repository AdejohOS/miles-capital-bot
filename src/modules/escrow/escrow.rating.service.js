import { db } from "../../database/db.js";
import { ESCROW_STATUS } from "../../utils/references.js";
import { EscrowRepository } from "./escrow.repository.js";
import { EscrowRatingRepository } from "./escrow.rating.repository.js";

export class EscrowRatingService {
  static async submit({ escrowId, reviewerId, rating, review = null }) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error("Please select a rating between 1 and 5 stars.");
    }

    return db.transaction(async (tx) => {
      const escrow = await EscrowRepository.findByIdTx(tx, escrowId);

      if (!escrow) {
        throw new Error("Escrow not found.");
      }

      if (escrow.status !== ESCROW_STATUS.COMPLETED) {
        throw new Error("You can only rate a completed escrow.");
      }

      let reviewedUserId;

      if (escrow.buyerId === reviewerId) {
        reviewedUserId = escrow.sellerId;
      } else if (escrow.sellerId === reviewerId) {
        reviewedUserId = escrow.buyerId;
      } else {
        throw new Error("You did not participate in this escrow.");
      }

      try {
        return await EscrowRatingRepository.create(tx, {
          escrowId,
          reviewerId,
          reviewedUserId,
          rating,
          review: review?.trim() || null,
        });
      } catch (error) {
        if (error.code === "23505") {
          throw new Error("You have already rated this escrow.");
        }

        throw error;
      }
    });
  }

  static async getSummary(userId) {
    return EscrowRatingRepository.getSummary(userId);
  }
}
