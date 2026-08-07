Page({
  data: {
    fav: false
  },

  toggleFav() {
    this.setData({ fav: !this.data.fav });
  },

  goBack() {
    wx.navigateBack({ delta: 1 });
  },

  onReserve() {
    wx.showToast({ title: 'Booking reserved! 🎉', icon: 'none' });
  }
});
