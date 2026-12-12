let me = null;
let myClubs = {};
let openClubId = null;

function isStaff() {
    return me && (me.role === 'LIBRARIAN' || me.role === 'ADMIN');
}

async function loadMyClubs() {
    myClubs = {};
    if (!me || me.role !== 'USER') return;
    const data = await api('/clubs/me');
    for (const c of data.clubs) {
        myClubs[c.club_id] = c;
    }
}

function buttonsFor(club) {
    if (!me) return '';
    if (isStaff()) {
        return `<button type="button" data-action="view" data-id="${club.id}">View members</button>`;
    }

    const mine = myClubs[club.id];
    if (!mine) {
        return `<button type="button" data-action="join" data-id="${club.id}">Request to join</button>`;
    }
    if (mine.status === 'REQUESTED') {
        return '<small>Request pending</small>';
    }
    if (mine.role === 'OWNER') {
        return `<button type="button" data-action="manage" data-id="${club.id}">Manage</button>`;
    }
    return `
        <button type="button" data-action="view" data-id="${club.id}">View members</button>
        <button type="button" data-action="leave" data-id="${club.id}" data-variant="danger">Leave</button>`;
}

async function loadClubs() {
    const list = document.getElementById('club-list');
    const data = await api('/clubs');

    if (data.clubs.length === 0) {
        list.innerHTML = '<p>No clubs yet.</p>';
        return;
    }

    let html = '';
    for (const c of data.clubs) {
        html += `
            <article>
                <h3>${esc(c.name)}</h3>
                <p>${esc(c.description)}</p>
                <p><small>Owner: ${esc(c.owner_name)} · Members: ${esc(c.members)}</small></p>
                ${buttonsFor(c)}
            </article>`;
    }
    list.innerHTML = html;
}

async function refresh() {
    await loadMyClubs();
    await loadClubs();
}

async function openClub(id, isOwner) {
    openClubId = id;
    document.getElementById('requests-box').hidden = !isOwner;

    if (isOwner) {
        const reqData = await api(`/clubs/${id}/requests`);
        const reqBody = document.getElementById('request-list');
        if (reqData.requests.length === 0) {
            reqBody.innerHTML = emptyRow(3, 'No pending requests.');
        } else {
            let html = '';
            for (const r of reqData.requests) {
                html += `
                    <tr>
                        <td>${esc(r.full_name)}</td>
                        <td>${fmtDate(r.requested_at)}</td>
                        <td>
                            <button type="button" data-decide="ACCEPT" data-user="${r.user_id}">Accept</button>
                            <button type="button" data-decide="REJECT" data-user="${r.user_id}" data-variant="danger">Reject</button>
                        </td>
                    </tr>`;
            }
            reqBody.innerHTML = html;
        }
    }

    const memData = await api(`/clubs/${id}/members`);
    let html = '';
    for (const m of memData.members) {
        html += `
            <tr>
                <td>${esc(m.full_name)}</td>
                <td>${esc(m.role)}</td>
            </tr>`;
    }
    document.getElementById('member-list').innerHTML = html;

    const manage = document.getElementById('manage');
    document.getElementById('manage-title').textContent = isOwner ? 'Manage your club' : 'Club members';
    manage.hidden = false;
}

document.getElementById('club-list').addEventListener('click', async (e) => {
    const action = e.target.dataset.action;
    const id = e.target.dataset.id;
    if (!action) return;

    try {
        if (action === 'join') {
            await api(`/clubs/${id}/join`, { method: 'POST' });
            showMessage('Request sent to the club owner.');
            await refresh();
        }
        if (action === 'leave') {
            if (!confirm('Leave this club?')) return;
            await api(`/clubs/${id}/membership`, { method: 'DELETE' });
            showMessage('You left the club.');
            document.getElementById('manage').hidden = true;
            await refresh();
        }
        if (action === 'manage') {
            await openClub(id, true);
        }
        if (action === 'view') {
            await openClub(id, false);
        }
    } catch (err) {
        showMessage(err.message, true);
    }
});

document.getElementById('request-list').addEventListener('click', async (e) => {
    const decision = e.target.dataset.decide;
    const userId = e.target.dataset.user;
    if (!decision) return;

    try {
        await api(`/clubs/${openClubId}/requests/${userId}`, { method: 'PATCH', body: { decision: decision } });
        if (decision === 'ACCEPT') {
            showMessage('Member accepted.');
        } else {
            showMessage('Request rejected.');
        }
        await openClub(openClubId, true);
        await loadClubs();
    } catch (err) {
        showMessage(err.message, true);
    }
});

document.getElementById('close-manage').addEventListener('click', () => {
    document.getElementById('manage').hidden = true;
    openClubId = null;
});

async function start() {
    me = await loadNav();
    try {
        await refresh();
    } catch (err) {
        showMessage(err.message, true);
    }
}

start();