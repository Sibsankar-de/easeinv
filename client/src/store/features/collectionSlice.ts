import { createSlice } from "@reduxjs/toolkit";
import api from "@/configs/axios-config";
import { CollectionDto } from "@/types/dto/collectionDto";
import { PaginatedPages } from "@/types/PageableType";
import { RootState } from "../store";
import { createApiThunk, setPagedDataToState, setState } from "../utils";

export interface FetchCollectionsPayload {
  storeId: string;
  page?: number;
  limit?: number;
  query?: string;
  sortBy?: "name" | "createdAt" | "updatedAt";
  sortOrder?: "asc" | "desc";
}

export interface CreateCollectionPayload {
  storeId: string;
  name: string;
  description?: string | null;
  thumbnailImageId?: string | null;
}

export interface UpdateCollectionPayload {
  storeId: string;
  id: string;
  name?: string;
  description?: string | null;
  thumbnailImageId?: string | null;
}

export const fetchCollectionsThunk = createApiThunk(
  "collections/list",
  async (payload: FetchCollectionsPayload) => {
    const params = new URLSearchParams({
      page: String(payload.page ?? 1),
      limit: String(payload.limit ?? 10),
    });
    if (payload.query) params.set("query", payload.query);
    if (payload.sortBy) params.set("sortBy", payload.sortBy);
    if (payload.sortOrder) params.set("sortOrder", payload.sortOrder);
    return api.get(`/collections/${payload.storeId}?${params.toString()}`);
  },
);

export const createCollectionThunk = createApiThunk(
  "collections/create",
  async ({ storeId, ...body }: CreateCollectionPayload) =>
    api.post(`/collections/${storeId}`, body),
);

export const updateCollectionThunk = createApiThunk(
  "collections/update",
  async ({ storeId, id, ...body }: UpdateCollectionPayload) =>
    api.patch(`/collections/${storeId}/${id}`, body),
);

export const deleteCollectionThunk = createApiThunk(
  "collections/delete",
  async (payload: { storeId: string; id: string }) =>
    api.delete(`/collections/${payload.storeId}/${payload.id}`),
);

const initialState = {
  data: {
    collectionList: {
      pages: {} as PaginatedPages<CollectionDto>,
      totalDocs: 0,
      totalPages: 0,
    },
  },
  status: "idle",
  createStatus: "idle",
  updateStatus: "idle",
  deleteStatus: "idle",
  error: null as unknown,
};

const collectionSlice = createSlice({
  name: "collections",
  initialState,
  reducers: {
    invalidateCollectionPages: (state) => {
      state.data.collectionList = {
        pages: {},
        totalDocs: 0,
        totalPages: 0,
      };
      state.status = "idle";
    },
    invalidateCollections: () => initialState,
  },
  extraReducers(builder) {
    builder
      .addCase(fetchCollectionsThunk.pending, setState)
      .addCase(fetchCollectionsThunk.rejected, setState)
      .addCase(fetchCollectionsThunk.fulfilled, (state, action) =>
        setPagedDataToState<CollectionDto>(
          state,
          action,
          "collectionList",
          "status",
        ),
      )
      .addCase(createCollectionThunk.pending, (state, action) =>
        setState(state, action, "createStatus"),
      )
      .addCase(createCollectionThunk.rejected, (state, action) =>
        setState(state, action, "createStatus"),
      )
      .addCase(createCollectionThunk.fulfilled, (state) => {
        state.createStatus = "success";
        state.error = null;
      })
      .addCase(updateCollectionThunk.pending, (state, action) =>
        setState(state, action, "updateStatus"),
      )
      .addCase(updateCollectionThunk.rejected, (state, action) =>
        setState(state, action, "updateStatus"),
      )
      .addCase(updateCollectionThunk.fulfilled, (state) => {
        state.updateStatus = "success";
        state.error = null;
      })
      .addCase(deleteCollectionThunk.pending, (state, action) =>
        setState(state, action, "deleteStatus"),
      )
      .addCase(deleteCollectionThunk.rejected, (state, action) =>
        setState(state, action, "deleteStatus"),
      )
      .addCase(deleteCollectionThunk.fulfilled, (state) => {
        state.deleteStatus = "success";
        state.error = null;
      });
  },
});

export const selectCollectionState = (state: RootState) => state.collections;
export const { invalidateCollectionPages, invalidateCollections } =
  collectionSlice.actions;
export default collectionSlice.reducer;
