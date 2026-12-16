const deliveryStates = new Map();

export function getDeliveryState(telegramId) {
  return deliveryStates.get(String(telegramId));
}

export function setDeliveryState(telegramId, state) {
  deliveryStates.set(String(telegramId), state);
}

export function clearDeliveryState(telegramId) {
  deliveryStates.delete(String(telegramId));
}
