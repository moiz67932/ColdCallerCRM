import assert from 'node:assert/strict';
import test from 'node:test';
import { audioRtp, microphoneEnergy } from '../../lib/dialer/rtp';
const report = (rows: object[]) => new Map(rows.map((row, index) => [String(index), row])) as unknown as RTCStatsReport;
test('outbound packets do not prove microphone sound', () => {
  const silent = report([{type:'outbound-rtp',kind:'audio',packetsSent:200}, {type:'media-source',kind:'audio',totalAudioEnergy:0}]);
  assert.equal(audioRtp(silent).sentPackets, 200);
  assert.equal(microphoneEnergy(silent), 0);
  assert.equal(microphoneEnergy(report([{type:'media-source',kind:'audio',totalAudioEnergy:0.8}])), 0.8);
});
test('unsupported capture energy stays unknown and remote energy is excluded', () => {
  assert.equal(microphoneEnergy(report([{type:'inbound-rtp',kind:'audio',totalAudioEnergy:10}])), null);
  assert.equal(microphoneEnergy(report([{type:'media-source',kind:'video',totalAudioEnergy:10}])), null);
});
