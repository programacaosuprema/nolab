export async function submitChallenge({
  domainUrl,
  id,
  commands,
  usedBlocks = [],
}) {
  const url = `${domainUrl}/challenge-play/${id}/submit`;

  /*console.log('URL da submissão:', url);

  console.log('Comandos enviados:', JSON.stringify(commands, null, 2));

  console.log('Blocos utilizados:', usedBlocks);**/

  try {
    const response = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        commands,
        usedBlocks,
      }),
    });

    //console.log('Status HTTP:', response.status);

    const data = await response.json();

    //console.log('Resposta do backend:', data);

    if (!response.ok) {
      throw new Error(data.message || data.error || 'Erro ao submeter solução');
    }

    return data;
  } catch (error) {
    console.error('Erro na submissão:', error);
    throw error;
  }
}

export async function abandonChallenge({ domainUrl, id }) {
  const response = await fetch(`${domainUrl}/challenge-play/${id}/abandon`, {
    method: 'POST',
    credentials: 'include',
  });

  const data = await response.json();

  if (!response.ok) {
    console.error('Erro na API de desistência:', {
      status: response.status,
      data,
    });

    throw new Error(
      data.error || data.message || 'Erro ao registrar desistência.'
    );
  }

  return data;
}

export async function expireChallenge({ domainUrl, id }) {
  const response = await fetch(`${domainUrl}/challenge-play/${id}/expire`, {
    method: 'POST',
    credentials: 'include',
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || data.error || 'Erro ao registrar tempo esgotado.'
    );
  }

  return data;
}

export async function getChallenge({ domainUrl, id }) {
  const res = await fetch(`${domainUrl}/challenges/${id}`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error('Erro ao carregar desafio');
  }

  const data = await res.json();

  //  normalização já dentro do service (melhor ainda)
  return {
    ...data,
    structure: data.structure || 'list',
    userStatus: data.userStatus || 'pending',
    userAttempts: data.userAttempts ?? 0,
  };
}

export async function getChallenges({ domainUrl, structure }) {
  const headers = { 'Content-Type': 'application/json' };

  const res = await fetch(`${domainUrl}/challenges?structure=${structure}`, {
    method: 'GET',
    credentials: 'include',
    headers,
  });

  if (!res.ok) {
    throw new Error('Erro ao carregar desafios');
  }

  const data = await res.json();

  if (!Array.isArray(data)) {
    throw new Error('Formato inválido da resposta');
  }

  return data;
}
