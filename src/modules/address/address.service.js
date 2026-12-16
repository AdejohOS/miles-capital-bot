import { AddressRepository } from "./address.repository.js";

export class AddressService {
  static async getOrAssignAddress(userId, network) {
    if (!["BTC", "TRC20"].includes(network)) {
      throw new Error("UNSUPPORTED_DEPOSIT_NETWORK");
    }

    const address = await AddressRepository.assignAvailableAddress(
      userId,
      network,
    );

    if (!address) {
      throw new Error("NO_AVAILABLE_ADDRESS");
    }

    return address;
  }
}
