export function formatMoney(amount) {
  const value = Number(amount);

  if (!Number.isFinite(value)) {
    throw new Error("Invalid money amount.");
  }

  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function toMinorUnits(amount) {
  const raw = String(amount).trim();

  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    throw new Error("Enter a valid amount with up to two decimals.");
  }

  const [whole, fraction = ""] = raw.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));

  if (!Number.isSafeInteger(cents) || cents <= 0) {
    throw new Error("Amount must be positive and within the supported limit.");
  }

  return cents;
}

export function fromMinorUnits(amount) {
  const cents = Number(amount);

  if (!Number.isSafeInteger(cents)) {
    throw new Error("Invalid minor-unit amount.");
  }

  return cents / 100;
}
