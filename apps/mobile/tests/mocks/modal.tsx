import { useEffect, useRef } from "react";
import { Platform, type ModalProps } from "react-native";

const Closed = jest.requireActual("@react-native/jest-preset/jest/mocks/Modal").default;

/** Closing modals of an iPhone that `hold` keeps on screen: each entry finishes one. */
let held: (() => void)[] | null = null;

/** From now on a closing modal is only gone once `finish` runs. Ends with `release`. */
export const closing = {
  hold: () => void (held = []),
  finish: () => held?.splice(0).forEach((done) => done()),
  release: () => void (held = null),
};

/** React Native's stand-in, plus `onDismiss` on iOS once the modal has closed, like the real one. */
export default function Modal(props: ModalProps) {
  const visible = props.visible !== false;
  const was = useRef(false);
  const onDismiss = useRef(props.onDismiss);
  const mounted = useRef(true);
  useEffect(() => {
    onDismiss.current = props.onDismiss;
  });
  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);
  useEffect(() => {
    const closes = was.current && !visible;
    was.current = visible;
    if (!closes || Platform.OS !== "ios") return;
    const done = () => void (mounted.current && onDismiss.current?.());
    if (held) held.push(done);
    else done();
  }, [visible]);
  return <Closed {...props} />;
}
