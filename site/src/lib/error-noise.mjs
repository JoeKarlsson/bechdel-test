// Which script errors the JS Error event skips: ones thrown by browser
// extensions, not by this site, Trusted Types refusals of policies the
// site never creates (extensions injecting into the page trip the CSP), and
// page transitions the browser dropped.

const EXTENSION = /(?:chrome|moz|safari-web)-extension:\/\//;

/**
 * True when an error came from a browser extension rather than the site.
 * @param {unknown} message the error message
 * @param {string} where the error's file and stack, as far as the browser gives them
 * @param {string[]} ownPolicies the Trusted Types policy names this site creates
 */
export function isExtensionNoise(message, where, ownPolicies) {
	if (EXTENSION.test(where) || EXTENSION.test(String(message))) return true;
	const policy = /Policy "([^"]+)" disallowed|policy named '([^']+)'/i.exec(String(message));
	return policy !== null && !ownPolicies.includes(policy[1] ?? policy[2]);
}

/**
 * True when a rejected promise is a view transition the browser dropped: skipped for a
 * newer one (AbortError), or aborted by a resize or a page already shown
 * (InvalidStateError). The page still changes, only without the animation.
 * @param {unknown} reason what the promise rejected with
 */
export function isDroppedTransition(reason) {
	if (!(reason instanceof Error)) return false;
	return ['AbortError', 'InvalidStateError'].includes(reason.name) && /^(?:Skipping view transition|Transition was)/.test(reason.message);
}
