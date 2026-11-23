import React from 'react';
import CrudScreen from '../../src/components/CrudScreen';
import { TASK_CONFIG } from '../../src/moduleConfigs';

export default function Tasks() { return <CrudScreen {...TASK_CONFIG} />; }
