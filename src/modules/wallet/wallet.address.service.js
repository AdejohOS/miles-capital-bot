import { WalletAddressRepository } from "./wallet.address.repository.js";

export class WalletAddressService {
  static async get(userId, network) {
    return WalletAddressRepository.find(userId, network);
  }

  static async save(userId, network, address) {
    const existing = await WalletAddressRepository.find(userId, network);

    if (existing) {
      return WalletAddressRepository.update(existing.id, address);
    }

    return WalletAddressRepository.create({
      userId,
      network,
      address,
    });
  }
}
