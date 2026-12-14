'use strict';

// Only repository roots are accepted. Rebuild outbound URLs from validated parts,
// including when displaying previously stored projects.
function repositoryUrl(value) {
  if (typeof value !== 'string') return '';
  const match = /^(?:https:\/\/)?(?:www\.)?github\.com\/([a-z0-9][a-z0-9-]{0,38})\/([a-z0-9_.-]{1,104})\/?(?:[?#][^\s]*)?$/i.exec(value.trim());
  if (!match) return '';
  const owner = match[1], repo = match[2].replace(/\.git$/i, '');
  if (owner.endsWith('-') || !repo || repo.length > 100 || /^\.{1,2}$/.test(repo)) return '';
  return 'https://github.com/' + owner + '/' + repo;
}

function cleanProject(input) {
  const url = repositoryUrl(input?.url);
  if (!url) return null;
  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 80) : '';
  const contribution = typeof input.contribution === 'string' ? input.contribution.trim().slice(0, 500) : '';
  return {name: name || url.split('/').pop(), url, contribution};
}

function readProjects(saved) {
  const seen = new Set(), projects = [];
  for (const input of Array.isArray(saved) ? saved : []) {
    const project = cleanProject(input);
    if (!project || seen.has(project.url.toLowerCase())) continue;
    seen.add(project.url.toLowerCase());
    projects.push(project);
  }
  return projects;
}

function projectSection() {
  const projects = readProjects(state.projects);
  return `<section class="panel github-projects" aria-labelledby="projects-title">
    <div class="project-heading">
      <span class="repo-icon">${icon('repository')}</span>
      <div><h2 id="projects-title" tabindex="-1">GitHub projects</h2>
      <p>${projects.length ? 'Open a repository to see the code on GitHub.' : 'Add a repository and describe what you built.'}</p></div>
      <button class="button primary" data-project="add">${icon('plus')}Add project</button>
    </div>
    ${projects.map((p,i)=>`<article class="repo-entry">
      <div class="repo-content"><h3>${esc(p.name)}</h3>
      <a class="repo-link" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${icon('code')}<span>${esc(p.url.slice('https://'.length))}</span><span class="sr-only"> (opens in a new tab)</span></a>
      ${p.contribution ? `<p>${esc(p.contribution)}</p>` : ''}</div>
      <div class="repo-actions">
        <button class="button" data-project="edit" data-index="${i}" aria-label="Edit ${esc(p.name)}">Edit</button>
        <button class="text-link" data-project="remove" data-index="${i}" aria-label="Remove ${esc(p.name)}">Remove</button>
      </div></article>`).join('')}
    <div class="repo-note">${icon('shield')}<span>${storageAvailable?'Saved in this browser.':'Available for this session only.'} GitHub links appear on your personal proof card and its download. Blind reviews exclude them.</span></div>
  </section>`;
}

function projectDialog(index) {
  const project = state.projects[index];
  if (index !== -1 && !project) return;
  openModal(`<form id="project-form" data-index="${index}">
    <div class="modal-header"><div><h2>${project?'Edit':'Add'} GitHub project</h2><p>Link a project you worked on, solo or with a team.</p></div>${closeButton()}</div>
    <div class="modal-body">
      <div class="form-field"><label for="repo-url">GitHub repository link</label>
      <input id="repo-url" name="url" type="text" inputmode="url" autocapitalize="none" spellcheck="false" required maxlength="512" placeholder="https://github.com/username/project" value="${esc(project?.url||'')}" aria-describedby="repo-error">
      <div class="repo-error" id="repo-error" role="alert"></div></div>
      <div class="form-field"><label for="repo-name">Project name <span>(optional)</span></label>
      <input id="repo-name" name="name" maxlength="80" placeholder="Defaults to the repository name" value="${esc(project?.name||'')}"></div>
      <div class="form-field"><label for="repo-work">Your contribution <span>(optional)</span></label>
      <textarea id="repo-work" name="contribution" rows="4" maxlength="500" placeholder="I built the search page and wrote tests for the filters.">${esc(project?.contribution||'')}</textarea></div>
      <p class="repo-hint">Anyone opening a private repository needs GitHub access.</p>
    </div>
    <div class="modal-footer"><button type="button" class="button" data-action="close-modal">Cancel</button>
    <button class="button primary" type="submit">${project?'Save changes':'Save project'}</button></div>
  </form>`);
}

function finishProjectChange(message) {
  save();
  closeModal();
  renderAndFocus('#projects-title');
  toast(storageAvailable ? message : 'Changes are in memory only. Browser storage is unavailable.');
}

document.addEventListener('submit', event => {
  const form = event.target;
  if (form.id !== 'project-form') return;
  event.preventDefault();
  const index = Number(form.dataset.index);
  const project = cleanProject(Object.fromEntries(new FormData(form)));
  const duplicate = project && state.projects.some((p,i)=>i!==index && p.url.toLowerCase()===project.url.toLowerCase());
  if (!project || duplicate) {
    form.querySelector('#repo-error').textContent = duplicate ? 'This repository is already on your proof card.' : 'Enter the repository root, for example https://github.com/username/project.';
    const input = form.querySelector('#repo-url');
    input.setAttribute('aria-invalid','true');
    input.focus();
    return;
  }
  if (index === -1) state.projects.push(project);
  else if (state.projects[index]) state.projects[index] = project;
  else return;
  finishProjectChange(index === -1 ? 'Project added to your proof card.' : 'Project updated.');
});

document.addEventListener('click', event => {
  const button = event.target.closest('[data-project]');
  if (!button) return;
  const action = button.dataset.project, index = Number(button.dataset.index);
  if (action === 'open') {
    navigate('passport');
    document.querySelector('#projects-title')?.focus();
    return;
  }
  if (action === 'add') return projectDialog(-1);
  if (!Number.isInteger(index) || !state.projects[index]) return;
  if (action === 'edit') return projectDialog(index);
  if (action === 'remove') {
    openModal(`<div class="modal-header"><div><h2>Remove project?</h2><p>This removes ${esc(state.projects[index].name)} from your proof card. The repository stays on GitHub.</p></div>${closeButton()}</div>
      <div class="modal-footer"><button class="button" data-action="close-modal">Cancel</button><button class="button primary" data-project="confirm-remove" data-index="${index}">Remove project</button></div>`);
  } else if (action === 'confirm-remove') {
    state.projects.splice(index,1);
    finishProjectChange('Project removed from your proof card.');
  }
});
