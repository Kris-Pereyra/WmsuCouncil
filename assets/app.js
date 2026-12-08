document.addEventListener('click', event => {
  const button = event.target.closest('[data-password-toggle]');
  if (!button) return;

  const input = button.parentElement.querySelector('input');
  if (!input) return;

  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  button.classList.toggle('is-visible', show);
  button.setAttribute('aria-pressed', String(show));
  const label = button.closest('label')?.querySelector('span')?.textContent.replace('*', '').trim().toLowerCase() || 'password';
  button.setAttribute('aria-label', `${show ? 'Hide' : 'Show'} ${label}`);
});

function updatePasswordChecklist(input) {
  const form = input.form;
  const checklistId = input.dataset.passwordChecklistInput;
  if (!form || !checklistId) return;

  const checklist = Array.from(form.querySelectorAll('[data-password-checklist]'))
    .find(list => list.dataset.passwordChecklist === checklistId);
  if (!checklist) return;

  const password = input.value;
  const checks = {
    length: Array.from(password).length >= 8,
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^\p{L}\p{N}]/u.test(password),
  };

  checklist.querySelectorAll('[data-rule]').forEach(item => {
    const met = checks[item.dataset.rule];
    item.hidden = met;
    item.setAttribute('aria-label', `${item.dataset.label}: not met`);
  });
  checklist.hidden = password.length === 0 || !checklist.querySelector('[data-rule]:not([hidden])');
}

function addPasswordChecklist(input, index) {
  const label = input.closest('label');
  const form = input.form;
  if (!label || !form) return;

  const checklistId = `password-checklist-${index}`;
  input.dataset.passwordChecklistInput = checklistId;
  const note = label.querySelector('small');
  if (note && note.textContent.includes('At least 8 characters')) note.remove();

  const checklist = document.createElement('ul');
  checklist.className = 'password-checklist';
  if (form.classList.contains('form')) checklist.classList.add('wide');
  checklist.dataset.passwordChecklist = checklistId;
  checklist.setAttribute('aria-label', 'Password requirements');

  [
    ['length', 'At least 8 characters'],
    ['uppercase', 'At least one uppercase letter'],
    ['lowercase', 'At least one lowercase letter'],
    ['number', 'At least one number'],
    ['special', 'At least one special character'],
  ].forEach(([rule, labelText]) => {
    const item = document.createElement('li');
    item.className = 'is-unmet';
    item.dataset.rule = rule;
    item.dataset.label = labelText;
    item.setAttribute('aria-label', `${labelText}: not met`);

    const icon = document.createElement('span');
    icon.className = 'password-checklist-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '✕';
    item.append(icon, document.createTextNode(labelText));
    checklist.append(item);
  });

  const confirmation = form.querySelector(`[name="${input.name}2"]`)?.closest('label');
  (confirmation || label).after(checklist);
  updatePasswordChecklist(input);
}

document.addEventListener('input', event => {
  if (event.target instanceof HTMLInputElement && event.target.hasAttribute('data-password-checklist-input')) {
    updatePasswordChecklist(event.target);
  }
});

document.querySelectorAll('input[autocomplete="new-password"]').forEach(input => {
  input.removeAttribute('pattern');
  input.removeAttribute('title');
});

document.querySelectorAll('input[autocomplete="new-password"][name="password"], input[autocomplete="new-password"][name="new"]')
  .forEach(addPasswordChecklist);
