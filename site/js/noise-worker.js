import { transfer } from './noise.js';

onmessage = ({ data: { id, index, path, heard } }) => postMessage({ id, index, result: transfer(path, heard) });
