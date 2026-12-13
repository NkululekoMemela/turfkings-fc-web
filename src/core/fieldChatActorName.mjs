// Keep the same precedence as chatProfileName in firestore.rules.
export function fieldChatActorName(profile = {}, account = {}) {
  return [profile.fullName, profile.displayName, profile.name, profile.shortName,
    account.displayName, account.email].find(value =>
      typeof value === "string" && value.length > 0 && value.length <= 100) || "";
}
