/** jsdom has no modal dialogs nor scrolling: just enough to open and close them. */
export function stubModalDialogs(): void {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  window.scrollTo = () => {};
}
