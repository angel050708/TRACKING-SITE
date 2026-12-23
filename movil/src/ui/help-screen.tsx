import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { help, openAppSettings } from "../device/phone";
import { Body, Button, Screen, Title } from "./parts";
import { colors, type } from "./theme";

type HelpScreenProps = {
  doneLabel: string;
  onDone: () => void;
  /** Only when there is no shift. */
  onChangeVehicle?: () => void;
  header?: ReactNode;
};

/** The steps for this phone's brand; the app's settings are one tap away. */
export function HelpScreen({ doneLabel, onDone, onChangeVehicle, header }: HelpScreenProps) {
  return (
    <Screen
      footer={
        <>
          <Button
            variant="secondary"
            label="Abrir ajustes de la app"
            onPress={() => void openAppSettings()}
          />
          <Button label={doneLabel} onPress={onDone} />
        </>
      }
    >
      {header}
      <Title>{`Ajustes para ${help.name}`}</Title>
      <Body>
        Para ahorrar batería, el teléfono puede cerrar la app en plena jornada. Evítalo así:
      </Body>
      {help.steps.map((step, i) => (
        <View key={step} accessible style={styles.step}>
          <Text style={styles.number}>{i + 1}</Text>
          <Text style={styles.text}>{step}</Text>
        </View>
      ))}
      <Body>Los nombres cambian un poco según el modelo.</Body>
      {onChangeVehicle && (
        <Button variant="secondary" label="Cambiar de vehículo" onPress={onChangeVehicle} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: "row", gap: 16 },
  number: { ...type.title, minWidth: 24, color: colors.plate },
  text: { ...type.body, flex: 1, paddingTop: 6, color: colors.asphalt },
});
