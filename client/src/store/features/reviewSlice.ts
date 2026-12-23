import api from "@/configs/axios-config";
import { ProductReviewDto, ReviewSummaryDto } from "@/types/dto/reviewDto";
import { PaginatedPages } from "@/types/PageableType";
import { createSlice } from "@reduxjs/toolkit";
import { RootState } from "../store";
import { createApiThunk, setPagedDataToState, setState } from "../utils";

export const fetchReviewListThunk = createApiThunk(
  "/reviews/list",
  async (payload: {
    storeId: string;
    page: number;
    limit: number;
    rating?: number;
    query?: string;
    sortBy?: "createdAt" | "rating";
    sortOrder?: "asc" | "desc";
  }) => {
    const params = new URLSearchParams({
      page: String(payload.page),
      limit: String(payload.limit),
    });
    if (payload.rating !== undefined) {
      params.set("rating", String(payload.rating));
    }
    if (payload.query) {
      params.set("query", payload.query);
    }
    if (payload.sortBy) {
      params.set("sortBy", payload.sortBy);
    }
    if (payload.sortOrder) {
      params.set("sortOrder", payload.sortOrder);
    }
    return await api.get(`/reviews/${payload.storeId}?${params.toString()}`);
  },
);

export const fetchReviewSummaryThunk = createApiThunk(
  "/reviews/summary",
  async (payload: { storeId: string }) =>
    await api.get(`/reviews/${payload.storeId}/summary`),
);

export const deleteReviewThunk = createApiThunk(
  "/reviews/delete",
  async (payload: { storeId: string; reviewId: string }) =>
    await api.delete(`/reviews/${payload.storeId}/${payload.reviewId}`),
);

const initialState = {
  data: {
    reviewPagedData: {
      pages: {} as PaginatedPages<ProductReviewDto>,
      totalDocs: 0,
      totalPages: 0,
    },
    summary: null as ReviewSummaryDto | null,
  },
  status: "idle",
  summaryStatus: "idle",
  error: null,
};

const reviewSlice = createSlice({
  name: "reviews",
  initialState,
  reducers: {
    invalidateReviewPages: (state) => {
      state.data.reviewPagedData = {
        pages: {},
        totalDocs: 0,
        totalPages: 0,
      };
      state.status = "idle";
    },
  },
  extraReducers(builder) {
    builder.addCase(fetchReviewListThunk.pending, (state, action) => {
      setState(state, action);
    });
    builder.addCase(fetchReviewListThunk.fulfilled, (state, action) => {
      setPagedDataToState<ProductReviewDto>(
        state,
        action,
        "reviewPagedData",
        "status",
      );
    });
    builder.addCase(fetchReviewListThunk.rejected, (state, action) => {
      setState(state, action);
    });

    builder.addCase(fetchReviewSummaryThunk.pending, (state, action) => {
      setState(state, action, "summaryStatus");
    });
    builder.addCase(fetchReviewSummaryThunk.fulfilled, (state, action) => {
      state.summaryStatus = "success";
      state.data.summary = action.payload;
      state.error = null;
    });
    builder.addCase(fetchReviewSummaryThunk.rejected, (state, action) => {
      setState(state, action, "summaryStatus");
    });
  },
});

export const { invalidateReviewPages } = reviewSlice.actions;

export const selectReviewState = (state: RootState) => state.review;

export default reviewSlice.reducer;
