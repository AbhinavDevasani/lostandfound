import AgentLog from '../models/AgentLog.js';
import { emitToAdmins } from '../utils/socket.js';

export async function logAgentActivity({
  agentName,
  task,
  inputReference = '',
  outputSummary = '',
  payload = null,
  status = 'success',
  executionTime = 0,
}) {
  try {
    const entry = await AgentLog.create({
      agentName,
      task,
      inputReference: String(inputReference),
      outputSummary,
      payload,
      status,
      executionTime,
    });

    emitToAdmins('agent:activity', entry.toObject());
    return entry;
  } catch (err) {
    console.error('[AgentLogger] Failed to write AgentLog:', err.message);
    return null;
  }
}

export async function runWithAgentLogging({ agentName, task, inputReference, fn }) {
  const start = Date.now();
  try {
    const result = await fn();
    const executionTime = Date.now() - start;
    const status = result?.usedFallback ? 'fallback' : 'success';
    await logAgentActivity({
      agentName,
      task,
      inputReference,
      outputSummary: result?.summary || `${task} completed (${status})`,
      payload: result?.logPayload || null,
      status,
      executionTime,
    });
    return result;
  } catch (error) {
    const executionTime = Date.now() - start;
    await logAgentActivity({
      agentName,
      task,
      inputReference,
      outputSummary: `Error: ${error.message}`,
      status: 'failed',
      executionTime,
    });
    throw error;
  }
}
