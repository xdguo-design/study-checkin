Page({
  data: {
    fav: false
  },

  toggleFav() {
    this.setData({ fav: !this.data.fav });
  },

  goDiscover() {
    wx.navigateTo({ url: '/pages/discover/discover' });
  }
});
