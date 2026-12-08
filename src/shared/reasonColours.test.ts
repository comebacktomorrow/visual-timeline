import { createDataFrame, createTheme, FieldType } from '@grafana/data';

import { reasonDisplay, REASON_STYLES } from '../vt/backends/reasons';
import { stateDisplay } from './hostState';
import { pauseStateMappings } from './sources';

/* Our pause reasons are defined once (REASON_STYLES). This keeps two of the
 * places that show them from drifting apart: our data source's value
 * mappings in Grafana, and the standalone viewer. (The third, the self-hosted
 * dashboard, moved to comebacktomorrow/visual-timeline-backend, so its
 * mappings are no longer checked against these.) */

const theme = createTheme();   // dark, the standalone viewer's colours

test('every reason looks the same in Grafana (value mappings) and in the standalone viewer', () => {
  const field = createDataFrame({ fields: [{ name: 'state', type: FieldType.string, values: [], config: { mappings: pauseStateMappings() } }] }).fields[0];
  const show = stateDisplay(field, theme);
  for (const reason of [...Object.keys(REASON_STYLES), 'maintenance', undefined]) {
    for (const intended of [true, false]) {
      // the state value our data source and the worker's /states send
      const value = (reason || 'paused') + (intended ? '' : ':unexpected');
      const grafana = show(value);
      const standalone = reasonDisplay(reason, intended);
      expect([value, grafana.label, grafana.color?.toUpperCase()]).toEqual([value, standalone.label, standalone.color?.toUpperCase()]);
    }
  }
});
