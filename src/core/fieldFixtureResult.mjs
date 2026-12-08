// A score must belong to this exact fixture, never just the same two Clubs.
export function fieldFixtureResult(fixture, results = []) {
  if (fixture.status !== 'completed') return null;
  const result = results.find(item => String(item.id) === String(fixture.id));
  if (!result) return null;
  if (result.teamAId === fixture.clubAId && result.teamBId === fixture.clubBId) return result;
  if (result.teamAId === fixture.clubBId && result.teamBId === fixture.clubAId) {
    return {...result, teamAId: fixture.clubAId, teamBId: fixture.clubBId, teamAName: result.teamBName, teamBName: result.teamAName, goalsA: result.goalsB, goalsB: result.goalsA};
  }
  return null;
}
