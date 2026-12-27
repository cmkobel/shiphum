import { transfer } from './noise.js';

onmessage = ({ data: { slot, id, index, path, heard, only } }) => postMessage({ slot, id, index, result: transfer(path, heard, { only }) });
