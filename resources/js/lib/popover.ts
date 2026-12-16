/**
 * Whether the browser has the Popover API. Safari before 17 and Firefox before 125 don't: there `popover` is an
 * attribute like any other and `showPopover` is missing, so whoever uses a popover shows the element itself.
 */
export function supportsPopover(): boolean {
    return typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;
}
