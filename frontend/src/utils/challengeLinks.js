// The server supplies only the storefront page for each challenge. No endpoint,
// parameter, hint, or payload is shipped to the client.
export function pageForChallenge(challenge) {
  return challenge?.page || '/challenges';
}

export function storefrontLink(challenge) {
  return pageForChallenge(challenge);
}
