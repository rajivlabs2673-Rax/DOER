import { requireNativeView } from 'expo';
import type { ViewProps } from 'react-native';

export type SelectedAppsViewProps = ViewProps & {
  /** Bump this number to make the view re-read the saved selection. */
  revision: number;
};

/** Native SwiftUI list of the selected apps, with their real icons and names. */
export default requireNativeView<SelectedAppsViewProps>('AppBlocker');
