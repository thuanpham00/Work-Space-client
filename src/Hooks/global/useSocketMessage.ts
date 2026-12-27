import { useQueryClient } from "react-query";
import { useUserStore } from "../../store/userStore";
import { usePreviewStore } from "../../store/previewStore";
import { SOCKET_LISTEN_EVENT } from "../events";
import { useSocketEvent } from "../useSocketEvent";

export function useSocketMessage() {
  const token = useUserStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  useSocketEvent(
    SOCKET_LISTEN_EVENT.RECEIVE_MESSAGE_GLOBAL,
    (message) => {
      usePreviewStore.getState().setPreviewFromMessage(message);
      queryClient.invalidateQueries({ queryKey: ["friendsChannels"] });
    },
    !!token,
  );
}
