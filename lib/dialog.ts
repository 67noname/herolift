export function showMessage(message: string, confirm = false): Promise<boolean> {
  const dialog = document.createElement('dialog');
  dialog.className = 'hero-dialog';
  const text = document.createElement('p');
  text.textContent = message;
  dialog.setAttribute('aria-label', message);
  dialog.append(text);
  const actions = document.createElement('div');
  dialog.append(actions);
  for (const [label, value] of [
    ...(confirm ? [[document.documentElement.lang === 'ru' ? 'Отмена' : 'Cancel', 'cancel']] : []),
    ['OK', 'ok'],
  ]) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => dialog.close(value);
    actions.append(button);
  }
  document.body.append(dialog);
  return new Promise(resolve => {
    dialog.onclose = () => { dialog.remove(); resolve(dialog.returnValue === 'ok'); };
    dialog.showModal();
  });
}
